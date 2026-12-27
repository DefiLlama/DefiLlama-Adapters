const { queryContract, queryContracts, sumTokens, queryContractWithRetries } = require('../helper/chain/cosmos')
const { PromisePool } = require('@supercharge/promise-pool')
const { transformDexBalances, transformBalances } = require('../helper/portedTokens')
const { getCache, setCache } = require('../helper/cache')
const sdk = require('@defillama/sdk')

const lowValueProject = 'cosmos-dex-low-value'

function extractTokenInfo(asset) {
  const { native_token, token, native } = asset.info
  for (const tObject of [native_token, token, native]) {
    if (!tObject) continue
    if (typeof tObject === 'string') return tObject
    const token = tObject.denom || tObject.contract_addr
    if (token) return token
  }
}

function getAssetInfo(asset) {
  return [extractTokenInfo(asset), Number(asset.amount)]
}

const MAX_START_AFTER_LEN = 1500

function assetInfoBytes(info) {
  return info.native_token?.denom ?? info.token?.contract_addr ?? info.native ?? ''
}

// shortest string that sorts strictly after `str` (bump the first bumpable ascii char and cut there)
function nextKeyAfter(str) {
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i)
    if (code < 0x7e) return str.slice(0, i) + String.fromCharCode(code + 1)
  }
  return str + '~'
}

// spam pairs with multi-KB denoms make the LCD GET url exceed its limit (414) when used as start_after,
// so replace them with a short synthetic bound that the factory orders right after the spam pair key.
// the factory pair key is the byte-sorted concat of the asset infos, so bumping the smaller one is enough.
function getStartAfter(pair) {
  const infos = pair.asset_infos
  if (JSON.stringify(infos).length <= MAX_START_AFTER_LEN) return infos
  const smallest = infos.map(assetInfoBytes).sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)))[0]
  return [{ native_token: { denom: nextKeyAfter(smallest) } }]
}

const WEEK = 7 * 24 * 3600
const LOW_VALUE_USD = 100
const MAX_FAILURES = 5

// Rough USD value of each pair, only used to tell which pairs are low value. A side is valued at its coins api price,
// else at the price implied by the deepest pair that holds the token next to a priced one. As in transformDexBalances,
// a pair with one valued side counts twice that side.
async function getPairValues(chain, pairs) {
  // the key and amount a balance ends up with after the same transform + token mapping the tvl goes through
  const toCoin = ({ addr, balance }) => {
    const [[key, amount] = []] = Object.entries(transformBalances(chain, { [addr]: balance || 0 }))
    return key === undefined ? {} : { key: key.includes(':') ? key : `coingecko:${key}`, amount: +amount }
  }
  const coins = new Map()
  pairs.forEach(({ assets }) => assets.forEach(asset => { if (asset.addr) coins.set(asset, toCoin(asset)) }))
  const prices = await sdk.coins.getPrices([...new Set([...coins.values()].map(i => i.key).filter(Boolean))], 'now')
  const usd = (asset) => {
    const { key, amount } = coins.get(asset) ?? {}
    const price = prices[key]
    return price?.price === undefined ? undefined : amount / 10 ** (price.decimals ?? 0) * price.price
  }

  const implied = {} // token -> [usd per unit, usd depth of the pair it came from]
  pairs.forEach(({ assets }) => {
    if (assets.length !== 2) return
    const values = assets.map(usd)
    const pricedIdx = values[0] !== undefined ? 0 : 1
    if ((values[0] === undefined) === (values[1] === undefined)) return
    const other = assets[1 - pricedIdx]
    if (!(other.balance > 0) || !(values[pricedIdx] > 0)) return
    if (!implied[other.addr] || implied[other.addr][1] < values[pricedIdx]) implied[other.addr] = [values[pricedIdx] / other.balance, values[pricedIdx]]
  })

  return pairs.map(({ assets }) => {
    const values = assets.map(asset => usd(asset) ?? (implied[asset.addr] ? asset.balance * implied[asset.addr][0] : 0))
    const valued = values.filter(v => v > 0)
    return assets.length === 2 && valued.length === 1 ? valued[0] * 2 : valued.reduce((a, b) => a + b, 0)
  })
}

async function getAllPairs(factory, chain, { blacklistedPairs = [], extraPairs = [], timestamp } = {}) {
  const blacklist = new Set(blacklistedPairs)
  let allPairs = []
  let currentPairs;
  const limit = factory === 'terra14x9fr055x5hvr48hzy2t4q7kvjvfttsvxusa4xsdcy702mnzsvuqprer8r' ? 29 : 30 // some weird native token issue at one of the pagination query
  do {
    const queryStr = `{"pairs": { "limit": ${limit} ${allPairs.length ? `,"start_after":${JSON.stringify(getStartAfter(allPairs[allPairs.length - 1]))}` : ""} }}`
    currentPairs = (await queryContract({ contract: factory, chain, data: queryStr })).pairs
    allPairs.push(...currentPairs.filter(pair => !blacklist.has(pair.contract_addr)))
  } while (currentPairs.length > 0)
  const knownPairs = new Set(allPairs.map(pair => pair.contract_addr))
  allPairs.push(...extraPairs.filter(contract => !knownPairs.has(contract)).map(contract_addr => ({ contract_addr })))

  // Reading a pool is one LCD query per pair and most pairs of a factory hold next to nothing. A pair worth less than
  // $100 is stored with the reserves it had, counted from the store, and read again once a week. Nothing is dropped
  // from TVL: a low-value pair is only up to a week stale. A new pair is not in the store, so it is read.
  const now = Math.floor(Date.now() / 1000)
  const isCurrentRun = !timestamp || timestamp > now - 3600
  const cacheKey = `${chain}-${factory}`
  // failures: consecutive runs in which a pair's pool query failed. Some pairs never answer (broken or migrated contract)
  // and each of them costs the query plus its retries on every run, so after MAX_FAILURES in a row a pair is stored
  // like a low-value one (with its last known reserves, if any) and tried again a week later.
  const { entries = {}, failures = {} } = isCurrentRun ? await getCache(lowValueProject, cacheKey) : {}
  const stored = [] // counted from the store
  const pending = [] // read now
  allPairs.forEach(pair => {
    const entry = entries[pair.contract_addr]
    if (entry && now - entry[0] < WEEK) stored.push({ assets: entry[1], addr: pair.contract_addr, pair_type: pair.pair_type })
    else pending.push(pair)
  })

  const fresh = []
  const transientErrors = new Set()
  const isTransientError = (e) => {
    const status = e?.response?.status ?? e?.status
    if ([408, 429, 502, 503, 504].includes(status)) return true
    return /429|502|503|504|timeout|ETIMEDOUT|ECONNRESET|ECONNREFUSED|EAI_AGAIN|socket hang up|fetch failed/i.test(String(e?.message ?? e))
  }
  const getPairPool = (async (pair) => {
    let pairRes
    try {
      pairRes = await queryContractWithRetries({ contract: pair.contract_addr, chain, data: { pool: {} } })
    } catch (e) {
      if (isTransientError(e)) transientErrors.add(pair.contract_addr)
      throw e
    }
    const pairDto = {}
    pairDto.assets = []
    pairDto.addr = pair.contract_addr
    pairRes.assets.forEach((asset, idx) => {
      const [addr, balance] = getAssetInfo(asset)
      pairDto.assets.push({ addr, balance })
    })
    pairDto.pair_type = pair.pair_type
    fresh.push(pairDto)
  })
  const { errors } = await PromisePool
    .withConcurrency(10)
    .for(pending)
    .process(getPairPool)
  if ((errors?.length ?? 0) > 50) {
    throw new Error(`Too many errors: ${errors.length}/${pending.length} on ${chain}`)
  }
  sdk.log(`cosmos dex ${chain} ${factory}: ${allPairs.length} pairs, ${stored.length} counted from the low-value store, ${fresh.length} read, ${errors?.length ?? 0} failed`)
  // a pair whose read failed is counted with its expired stored reserves if it has any, and is read again next run
  const read = new Set(fresh.map(pair => pair.addr))
  pending.forEach(pair => {
    const entry = entries[pair.contract_addr]
    if (!read.has(pair.contract_addr) && entry) stored.push({ assets: entry[1], addr: pair.contract_addr, pair_type: pair.pair_type })
  })

  if (isCurrentRun && pending.length) {
    try {
      const values = await getPairValues(chain, fresh)
      fresh.forEach((pair, i) => {
        delete failures[pair.addr]
        // a pair gets a random age the first time it is stored, so the weekly re-reads spread across runs
        if (values[i] < LOW_VALUE_USD) entries[pair.addr] = [entries[pair.addr] ? now : now - Math.floor(Math.random() * WEEK), pair.assets]
        else delete entries[pair.addr]
      })
      pending.forEach(({ contract_addr }) => {
        if (read.has(contract_addr) || transientErrors.has(contract_addr)) return
        failures[contract_addr] = (failures[contract_addr] ?? 0) + 1
        if (failures[contract_addr] >= MAX_FAILURES) entries[contract_addr] = [now, entries[contract_addr]?.[1] ?? []]
      })
      const listed = new Set(allPairs.map(pair => pair.contract_addr))
      for (const store of [entries, failures])
        Object.keys(store).forEach(addr => { if (!listed.has(addr)) delete store[addr] })
      await setCache(lowValueProject, cacheKey, { entries, failures })
    } catch (e) {
      sdk.log('cosmos dex: could not update the low-value pair store', chain, factory, e?.message)
    }
  }
  return fresh.concat(stored)
}

const isNotXYK = (pair) => pair.pair_type && pair.pair_type.custom === 'concentrated'

function getFactoryTvl(factory, { blacklistedPairs = [], extraPairs = [] } = {}) {
  return async (api) => {
    const pairs = (await getAllPairs(factory, api.chain, { blacklistedPairs, extraPairs, timestamp: api.timestamp })).filter(pair => (pair.assets[0]?.balance && pair.assets[1]?.balance))

    const otherPairs = pairs.filter(isNotXYK)
    const xykPairs = pairs.filter(pair => !isNotXYK(pair))
    otherPairs.forEach(({ assets }) => {
      api.add(assets[0].addr, assets[0].balance)
      api.add(assets[1].addr, assets[1].balance)
    })

    const data = xykPairs.map(({ assets }) => ({
      token0: assets[0].addr,
      token0Bal: assets[0].balance,
      token1: assets[1].addr,
      token1Bal: assets[1].balance,
    }))
    return transformDexBalances({ api, data })
  }
}


function getSeiDexTvl(codeId) {
  return async (api) => {
    const chain = api.chain
    const contracts = await queryContracts({ chain, codeId, })
    return sumTokens({ chain, owners: contracts })
  }
}

module.exports = {
  getFactoryTvl,
  getSeiDexTvl,
  getAssetInfo,
}
