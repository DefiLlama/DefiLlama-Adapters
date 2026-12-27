const sdk = require('@defillama/sdk');

const { getFixBalances, } = require('../portedTokens')
const { getCoreAssets } = require('../tokenMapping')
const { getUniqueAddresses, sliceIntoChunks, sleep, log } = require('../utils')
const { getTokenPrices, getLPList } = require('./sumUnknownTokens')
const { getLowValueCache } = require('./lowValue')

// when `api` is passed, chain/block are taken from it and the result is also added to api's balances
//
// `project` (with `api`): a locker holds hundreds of thousands of LP tokens of which nearly all are withdrawn or dust,
// and reading each of them is 1-3 calls on every run. With `project` set, an LP whose locked amount is worth less than
// $100 is stored with the balances it added and counted from the store, and it is read again once a week (lowValue.js).
// Nothing is dropped from TVL: a low-value lock is only up to a week stale. A new lock is not in the store, so it is read.
async function vestingHelper({
  api, coreAssets = [], owner, tokens, chain = 'ethereum', block, restrictTokenRatio, blacklist = [], skipConversion = false, onlyLPs, minLPRatio,
  log_coreAssetPrices = [], log_minTokenValue = 1e6, useDefaultCoreAssets = false, cache = {}, project,
}) {
  if (api) {
    chain = api.chain ?? chain
    block = api.block ?? block
  }
  const callApi = api ?? new sdk.ChainApi({ chain, block })
  if (!coreAssets.length && useDefaultCoreAssets)
    coreAssets = getCoreAssets(chain)
  const core = new Set(coreAssets.map(i => i.toLowerCase()))

  tokens = getUniqueAddresses(tokens)
  blacklist = getUniqueAddresses(blacklist)
  tokens = tokens.filter(t => !blacklist.includes(t))
  const finalBalances = {}
  const prefix = chain + ':'
  const addBalance = (token, amount) => sdk.util.sumSingleBalance(finalBalances, token.includes(':') ? token : prefix + token, amount)

  let lowValue
  if (api && project)
    lowValue = await getLowValueCache({
      api: { chain, timestamp: api.timestamp, add: addBalance }, project, key: `${chain}/${owner.toLowerCase()}`, checkpointEvery: 50000,
      // a pair of two tokens with no price is worth $0 today: it is stored with its token amounts, so it counts if they get a price
      ignoreUnpriced: true, keepUnpriced: true,
    })

  // An LP without a core asset is valued with the price of one of its tokens in another locked LP of the same chunk of the
  // token list, so the chunks stay what they always were (the token list only grows at its end) whatever part of one is read
  const chunkSize = chain === 'polygon' ? 250 : 10000 // polygon has a lower gas limit
  const chunks = sliceIntoChunks(tokens, chunkSize)
  let toRecord = []
  for (let i = 0; i < chunks.length; i++) {
    // we count only LP tokens for vesting protocols. Symbols are stored in `cache`, so only new tokens are read here
    let chunk = await getLPList({ lps: chunks[i], chain, block, cache })
    if (lowValue) chunk = lowValue.filter(chunk)  // counts the stored low-value locks, returns the ones to read
    if (!chunk.length) continue
    log('resolving for %s/%s of total tokens: %s, LPs to read: %s (chain: %s)', i + 1, chunks.length, tokens.length, chunk.length, chain)

    const locked = await callApi.multiCall({ abi: 'erc20:balanceOf', calls: chunk.map(lp => ({ target: lp, params: owner })), permitFailure: true })
    const balances = {}
    const failed = new Set()
    chunk.forEach((lp, idx) => {
      if (locked[idx] == null) failed.add(lp)
      else if (+locked[idx] > 0) balances[prefix + lp] = locked[idx]
    })
    // we only care about LPs that are still locked in the protocol, we can ignore withdrawn LPs
    const lockedLPs = chunk.filter(lp => balances[prefix + lp])
    const perLPBalances = {}
    let keepReading = new Set()
    if (lockedLPs.length) {
      const { updateBalances, pairBalances } = await getTokenPrices({ cache, coreAssets, lps: lockedLPs, allLps: true, chain, block, restrictTokenRatio, blacklist, log_coreAssetPrices, log_minTokenValue, minLPRatio, permitFailure: true, })
      await updateBalances(balances, { skipConversion, onlyLPs, perLPBalances })
      if (lowValue) keepReading = getPriceSources({ lps: lockedLPs, pairs: cache.pairData, pairBalances, core })
    }

    if (!lowValue) {
      Object.entries(balances).forEach(([token, bal]) => sdk.util.sumSingleBalance(finalBalances, token, bal))
    } else {
      const always = []
      chunk.forEach(lp => {
        if (failed.has(lp)) return // left out of this run and not stored, so it is read again on the next run
        const lpBalances = perLPBalances[lp]
        if (balances[prefix + lp] && !lpBalances) {
          if (!onlyLPs) addBalance(lp, balances[prefix + lp]) // could not be resolved: counted as the LP token, not stored
          return
        }
        const held = Object.fromEntries(Object.entries(lpBalances ?? {}).map(([token, bal]) => [token.startsWith(prefix) ? token.slice(prefix.length) : token, bal]))
        if (keepReading.has(lp)) always.push([lp, held])
        else toRecord.push([lp, held])
      })
      lowValue.count(always)
      if (toRecord.length >= 20000) {
        await lowValue.record(toRecord)
        toRecord = []
      }
    }
    if (chunk.length > 1000 && i > 3 && i % 2 === 0) await sleep(1000)
  }
  if (lowValue) {
    await lowValue.record(toRecord)
    await lowValue.save()
  }
  const fixBalances = getFixBalances(chain)
  fixBalances(finalBalances)
  if (api) api.addBalances(finalBalances)
  return finalBalances
}

// The LPs that give the others their value, which have to be read on every run however little of them is locked:
// - an LP of a token against a core asset, when that token is in an LP that has no core asset (it sets the token's price)
// - the LP with the most of each core asset: a price is used only if its pool holds minLPRatio % of what that one holds
// Without an LP that has no core asset nothing is valued through another LP, and there is nothing to keep.
function getPriceSources({ lps, pairs = {}, pairBalances = {}, core }) {
  const needed = new Set()
  const sources = []
  lps.forEach(lp => {
    const { token0Address: token0, token1Address: token1 } = pairs[lp] ?? {}
    if (!token0 || !token1) return
    const isCore0 = core.has(token0)
    const isCore1 = core.has(token1)
    if (!isCore0 && !isCore1) {
      needed.add(token0)
      needed.add(token1)
    } else if (isCore0 !== isCore1)
      sources.push({ lp, token: isCore0 ? token1 : token0, coreAsset: isCore0 ? token0 : token1 })
  })

  const keep = new Set()
  if (!needed.size) return keep
  const largest = {}
  sources.forEach(({ lp, token, coreAsset }) => {
    if (needed.has(token)) keep.add(lp)
    const amount = +(pairBalances[lp]?.[coreAsset] ?? 0)
    if (!largest[coreAsset] || amount > largest[coreAsset].amount) largest[coreAsset] = { lp, amount }
  })
  Object.values(largest).forEach(({ lp }) => keep.add(lp))
  return keep
}

module.exports = {
  vestingHelper,
}
