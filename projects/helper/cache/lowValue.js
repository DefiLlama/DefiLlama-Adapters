const sdk = require('@defillama/sdk')
const { getCache, setCache } = require('../cache')
const { nullAddress } = require('../tokenMapping')
const uniV3ABI = require('../abis/uniV3.json')

const WEEK = 7 * 24 * 3600

/**
 * For adapters that read many accounts (wallets, vaults, markets, ...) of which most hold next to nothing.
 * An account worth less than `thresholdUSD` is stored with the balances it held, and for the next week those
 * stored balances are counted instead of reading the account again. Nothing is dropped from TVL: a low-value
 * account is only up to a week stale.
 *
 *   const lowValue = await getLowValueCache({ api, project: 'my-project' })
 *   const ids = lowValue.filter(allIds)             // counts the stored balances of fresh low-value ids, returns the rest
 *   ...read balances of `ids`...
 *   await lowValue.record([[id, { [token]: amount }], ...])   // counts them, and stores the low-value ones
 *   lowValue.count([[id, { [token]: amount }], ...])          // optional: counts ids that must be read on every run
 *   lowValue.keepOnly(allIds)                                 // optional: forgets the ids that no longer exist
 *   await lowValue.save()
 *
 * - record() saves every `checkpointEvery` ids, so a run that is killed half way does not lose what it read.
 * - An account holding a token with no price is never treated as low value.
 * - The first time an account is stored it gets a random age, so the weekly re-reads spread across runs.
 * - A run at a past timestamp reads every account and stores nothing: "low value" is only known for now.
 * - `priceKey`: optional `token => coins api key`, when a token's key is not `<chain>:<token>` (eg. ibc denoms).
 * - `ignoreUnpriced`: a token with no price counts as $0 instead of making its account "not low value", and is left
 *    out of the stored balances. With `keepUnpriced` it is stored too, so it is still counted if it gets a price.
 */
async function getLowValueCache({ api, project, key, thresholdUSD = 100, recheckSeconds = WEEK, checkpointEvery = 2000, ignoreUnpriced = false, keepUnpriced = false, priceKey: customPriceKey }) {
  const now = Math.floor(Date.now() / 1000)
  const isCurrentRun = !api.timestamp || api.timestamp > now - 3600
  const cacheKey = `low-value/${key ?? api.chain}`
  const { entries = {} } = isCurrentRun ? await getCache(project, cacheKey) : {}
  let unsaved = 0

  // `priceKey(token)`: the coins api key of a token, for chains where it is not `<chain>:<token>` (eg. ibc denoms)
  const priceKey = customPriceKey ?? (token => `${api.chain}:${/^0x/i.test(token) ? token.toLowerCase() : token}`)

  function filter(ids) {
    const len = ids.length
    const pending = []
    for (let i = 0; i < len; i++) {
      const id = ids[i]
      const entry = entries[id]
      if (!entry || now - entry[0] >= recheckSeconds) {
        pending.push(id)
      } else {
        const bals = entry[1]
        for (const token in bals) {
          if (Object.hasOwn(bals, token)) api.add(token, bals[token])
        }
      }
    }
    return pending
  }

  async function record(results) {
    const resLen = results.length
    if (!resLen) return

    const tokens = isCurrentRun ? new Set() : null
    for (let i = 0; i < resLen; i++) {
      const balances = results[i][1]
      for (const token in balances) {
        if (!Object.hasOwn(balances, token)) continue
        const amount = balances[token]
        api.add(token, amount)
        if (tokens && +amount) tokens.add(token)
      }
    }
    if (!isCurrentRun) return

    const tokenCount = tokens.size
    let priceInfo = null
    if (tokenCount) {
      const tokenList = new Array(tokenCount)
      const priceKeys = new Array(tokenCount)
      let tIdx = 0
      for (const token of tokens) {
        tokenList[tIdx] = token
        priceKeys[tIdx++] = priceKey(token)
      }
      const prices = await sdk.coins.getPrices(priceKeys, 'now')
      priceInfo = Object.create(null)
      for (let i = 0; i < tokenCount; i++) {
        const p = prices[priceKeys[i]]
        if (p?.price === undefined) {
          priceInfo[tokenList[i]] = null
        } else {
          const decimals = p.decimals ?? 0
          priceInfo[tokenList[i]] = {
            divisor: decimals === 0 ? 1 : 10 ** decimals,
            price: p.price,
          }
        }
      }
    }

    for (let i = 0; i < resLen; i++) {
      const row = results[i]
      const id = row[0]
      const balances = row[1]
      let usdValue = 0
      let stored = null
      for (const token in balances) {
        const rawAmount = balances[token]
        if (!+rawAmount) {
          if (stored === null) stored = Object.assign({}, balances)
          delete stored[token]
          continue
        }
        const info = priceInfo ? priceInfo[token] : null
        if (info === undefined) continue
        if (info === null) {
          if (!ignoreUnpriced) {
            usdValue = Infinity
            if (typeof rawAmount === 'string') {
              if (stored === null) stored = Object.assign({}, balances)
              stored[token] = rawAmount
            } else {
              if (stored === null) stored = Object.assign({}, balances)
              stored[token] = String(rawAmount)
            }
          } else if (keepUnpriced) {
            if (typeof rawAmount !== 'string') {
              if (stored === null) stored = Object.assign({}, balances)
              stored[token] = String(rawAmount)
            }
          } else {
            if (stored === null) stored = Object.assign({}, balances)
            delete stored[token]
          }
        } else {
          usdValue += (rawAmount / info.divisor) * info.price
          if (typeof rawAmount !== 'string') {
            if (stored === null) stored = Object.assign({}, balances)
            stored[token] = String(rawAmount)
          }
        }
      }
      if (usdValue < thresholdUSD) entries[id] = [entries[id] ? now : now - ((Math.random() * recheckSeconds) | 0), stored ?? balances]
      else delete entries[id]
    }

    unsaved += resLen
    if (unsaved >= checkpointEvery) await save()
  }

  // counts balances of ids that must be read on every run whatever they are worth: they are never stored
  function count(results) {
    const resLen = results.length
    for (let i = 0; i < resLen; i++) {
      const row = results[i]
      const balances = row[1]
      for (const token in balances) {
        if (Object.hasOwn(balances, token)) api.add(token, balances[token])
      }
      if (!isCurrentRun) continue
      const id = row[0]
      if (!entries[id]) continue
      delete entries[id]
      unsaved++
    }
  }

  // drops what is stored for ids that are gone (resolved markets, closed pools), so the store does not grow for ever
  function keepOnly(ids) {
    if (!isCurrentRun) return
    const current = new Set()
    for (let i = 0; i < ids.length; i++) current.add(String(ids[i]))
    for (const id in entries) {
      if (!Object.hasOwn(entries, id) || current.has(id)) continue
      delete entries[id]
      unsaved++
    }
  }

  async function save() {
    if (!isCurrentRun || !unsaved) return
    await setCache(project, cacheKey, { entries })
    unsaved = 0
  }

  return { filter, record, count, keepOnly, save }
}

const MULTICALL3 = '0xcA11bde05977b3631167028862bE2a173976CA11'

/**
 * api.sumTokens for a very large list of owners (one account per user), with the low-value store above:
 * owners worth less than `thresholdUSD` are counted from the store and read again once a week.
 *
 *   await sumTokensLowValue({ api, project: 'my-project', owners, tokens })
 *
 * - `tokens`: erc20s, plus the null address for the gas token (read with Multicall3 getEthBalance).
 * - `transform(balances, owner)`: optional, returns the balances to count for an owner (eg. a share token turned into
 *    its underlying). It gets and returns `{ [token]: amount }`, token addresses in lower case.
 * - `freshCount`: for a list that is oldest first (built from event logs), the newest owners are read on every run
 *    whatever they hold, because a new account starts empty and is funded afterwards.
 * - An owner with a failed read is counted with what was read and is not stored, so it is read again next run.
 * - `key` separates several owner lists of one project on the same chain.
 */
async function sumTokensLowValue({ api, project, key, owners, tokens, transform, freshCount = 0, groupSize = 2000, thresholdUSD, recheckSeconds }) {
  const lowValue = await getLowValueCache({ api, project, key, thresholdUSD, recheckSeconds, checkpointEvery: groupSize })
  const uniqueTokens = new Set()
  for (let i = 0; i < tokens.length; i++) uniqueTokens.add(tokens[i].toLowerCase())
  const erc20s = []
  let hasNative = false
  for (const token of uniqueTokens) {
    if (token === nullAddress) hasNative = true
    else erc20s.push(token)
  }
  const uniqueOwners = new Set()
  for (let i = 0; i < owners.length; i++) uniqueOwners.add(owners[i].toLowerCase())
  const ownerList = [...uniqueOwners]
  const firstFresh = Math.max(0, ownerList.length - freshCount)
  const freshSet = freshCount > 0 ? new Set(ownerList.slice(firstFresh)) : null
  const pending = freshCount > 0
    ? lowValue.filter(ownerList.slice(0, firstFresh)).concat(ownerList.slice(firstFresh))
    : lowValue.filter(ownerList)
  const erc20Len = erc20s.length

  for (let offset = 0; offset < pending.length; offset += groupSize) {
    const groupLen = Math.min(groupSize, pending.length - offset)
    const group = pending.slice(offset, offset + groupSize)
    const held = new Array(groupLen)
    for (let i = 0; i < groupLen; i++) held[i] = {}
    const failed = new Set()

    const [erc20Bals, nativeBals] = await Promise.all([
      erc20Len ? (async () => {
        const calls = new Array(groupLen * erc20Len)
        let k = 0
        for (let i = 0; i < groupLen; i++) {
          const owner = group[i]
          for (let j = 0; j < erc20Len; j++) calls[k++] = { target: erc20s[j], params: owner }
        }
        return api.multiCall({ abi: 'erc20:balanceOf', calls, permitFailure: true })
      })() : null,
      hasNative
        ? api.multiCall({ abi: 'function getEthBalance(address) view returns (uint256)', target: MULTICALL3, calls: group, permitFailure: true })
        : null,
    ])

    if (erc20Bals) {
      let k = 0
      for (let i = 0; i < groupLen; i++) {
        const ownerHeld = held[i]
        for (let j = 0; j < erc20Len; j++) {
          const balance = erc20Bals[k++]
          if (balance == null) failed.add(i)
          else ownerHeld[erc20s[j]] = balance
        }
      }
    }
    if (nativeBals) {
      for (let i = 0; i < groupLen; i++) {
        const balance = nativeBals[i]
        if (balance == null) failed.add(i)
        else held[i][nullAddress] = balance
      }
    }

    const results = []
    const freshResults = []
    for (let i = 0; i < groupLen; i++) {
      const owner = group[i]
      const balances = transform ? transform(held[i], owner) : held[i]
      if (failed.has(i)) {
        for (const token in balances) {
          if (Object.hasOwn(balances, token)) api.add(token, balances[token])
        }
      } else if (freshSet !== null && freshSet.has(owner)) {
        freshResults.push([owner, balances])
      } else {
        results.push([owner, balances])
      }
    }
    lowValue.count(freshResults)
    await lowValue.record(results)
  }
  await lowValue.save()
}

/**
 * The same for owners that each hold their own tokens (every pool of a dex): `ownerTokens` is [[[token0, token1], owner], ...]
 *
 *   await sumOwnerTokensLowValue({ api, project: 'my-dex', ownerTokens })
 *
 * - erc20s only.
 * - A token with no price counts as $0 and is left out of what is stored for a low-value owner, so the long tail of
 *    unpriced tokens is neither read nor returned on every run. If it gets a price, the weekly read picks it up.
 * - `freshCount`: for a list that is oldest first, the newest owners are read on every run whatever they hold.
 * - An owner with a failed read is counted with what was read and is not stored, so it is read again next run.
 */
async function sumOwnerTokensLowValue({ api, project, key, ownerTokens, blacklistedTokens = [], blacklistedOwners = [], freshCount = 0, groupSize = 5000, thresholdUSD, recheckSeconds }) {
  const lowValue = await getLowValueCache({ api, project, key, thresholdUSD, recheckSeconds, checkpointEvery: groupSize * 4, ignoreUnpriced: true })
  const skipTokens = new Set()
  for (let i = 0; i < blacklistedTokens.length; i++) skipTokens.add(blacklistedTokens[i].toLowerCase())
  const skipOwners = new Set()
  for (let i = 0; i < blacklistedOwners.length; i++) skipOwners.add(blacklistedOwners[i].toLowerCase())
  const hasSkipTokens = skipTokens.size > 0
  const hasSkipOwners = skipOwners.size > 0

  const tokensOf = Object.create(null)
  const tokenLowerMap = new Map()
  for (let i = 0; i < ownerTokens.length; i++) {
    const [rawTokens, rawOwner] = ownerTokens[i]
    const owner = rawOwner.toLowerCase()
    if (hasSkipOwners && skipOwners.has(owner)) continue
    let list = tokensOf[owner]
    if (list === undefined) list = tokensOf[owner] = []
    for (let j = 0; j < rawTokens.length; j++) {
      const raw = rawTokens[j]
      let tok = tokenLowerMap.get(raw)
      if (tok === undefined) {
        tok = raw.toLowerCase()
        tokenLowerMap.set(raw, tok)
      }
      if (hasSkipTokens && skipTokens.has(tok)) continue
      const len = list.length
      if (len === 0) {
        list.push(tok)
      } else if (len === 1) {
        if (list[0] !== tok) list.push(tok)
      } else if (len === 2) {
        if (list[0] !== tok && list[1] !== tok) list.push(tok)
      } else if (!list.includes(tok)) {
        list.push(tok)
      }
    }
  }

  const owners = Object.keys(tokensOf)
  const firstFresh = Math.max(0, owners.length - freshCount)
  const freshSet = freshCount > 0 ? new Set(owners.slice(firstFresh)) : null
  const pending = freshCount > 0
    ? lowValue.filter(owners.slice(0, firstFresh)).concat(owners.slice(firstFresh))
    : lowValue.filter(owners)
  sdk.log(`${project} ${key ?? api.chain}: ${owners.length} owners, ${owners.length - pending.length} counted from the low-value store, ${pending.length} to read`)

  for (let offset = 0; offset < pending.length; offset += groupSize) {
    const groupLen = Math.min(groupSize, pending.length - offset)
    const group = pending.slice(offset, offset + groupSize)
    let totalCalls = 0
    for (let i = 0; i < groupLen; i++) totalCalls += tokensOf[group[i]].length
    const calls = new Array(totalCalls)
    let k = 0
    for (let i = 0; i < groupLen; i++) {
      const owner = group[i]
      const ownerToks = tokensOf[owner]
      for (let j = 0; j < ownerToks.length; j++) calls[k++] = { target: ownerToks[j], params: owner }
    }
    const balances = totalCalls ? await api.multiCall({ abi: 'erc20:balanceOf', calls, permitFailure: true }) : []
    const held = Object.create(null)
    const failed = new Set()
    for (let i = 0; i < balances.length; i++) {
      const { target: token, params: owner } = calls[i]
      let ownerHeld = held[owner]
      if (!ownerHeld) ownerHeld = held[owner] = {}
      const balance = balances[i]
      if (balance == null) failed.add(owner)
      else ownerHeld[token] = balance
    }

    const results = []
    const freshResults = []
    for (let i = 0; i < groupLen; i++) {
      const owner = group[i]
      const ownerHeld = held[owner] ?? {}
      if (failed.has(owner)) {
        for (const token in ownerHeld) {
          if (Object.hasOwn(ownerHeld, token)) api.add(token, ownerHeld[token])
        }
      } else if (freshSet !== null && freshSet.has(owner)) {
        freshResults.push([owner, ownerHeld])
      } else {
        results.push([owner, ownerHeld])
      }
    }
    lowValue.count(freshResults)
    await lowValue.record(results)
  }
  await lowValue.save()
}

// Position ids of an owner that never lets a position go (a locker). ERC721Enumerable keeps the order of such an
// owner's list, so only the indexes past the stored length are read.
async function getLockedPositionIds({ api, project, key, nftAddress, owner }) {
  const now = Math.floor(Date.now() / 1000)
  const isCurrentRun = !api.timestamp || api.timestamp > now - 3600
  const cacheKey = `position-ids/${key ?? api.chain}`
  const count = +(await api.call({ target: nftAddress, abi: 'erc20:balanceOf', params: owner }))
  let { ids = [] } = isCurrentRun ? await getCache(project, cacheKey) : {}
  if (ids.length > count) ids = [] // a position left the owner after all: the indexes moved, read them all again
  if (ids.length === count) return ids

  const missing = count - ids.length
  const calls = new Array(missing)
  for (let i = 0; i < missing; i++) calls[i] = { params: [owner, ids.length + i] }
  const more = await api.multiCall({ target: nftAddress, abi: uniV3ABI.tokenOfOwnerByIndex, calls, permitFailure: true })
  let complete = true
  for (let i = 0; i < more.length; i++) {
    const id = more[i]
    if (id != null) ids.push(String(id))
    else complete = false
  }
  // a list with a failed read in it is used for this run only
  if (isCurrentRun && complete) await setCache(project, cacheKey, { ids })
  return ids
}

/**
 * Uniswap V3 NFT positions with the low-value store above, for launchpads and lockers holding tens of thousands of
 * positions of which most are worth next to nothing. A position worth less than `thresholdUSD` is stored with its
 * balances, counted from the store, and read again once a week.
 *
 *   await sumUniV3PositionsLowValue({ api, project: 'my-project', nftAddress, lockedOwner: locker, whitelistedTokens })
 *
 * - `positionIds`, oldest first, or `lockedOwner`: an owner that never lets a position go, whose id list is stored and
 *    only extended (see getLockedPositionIds).
 * - `whitelistedTokens`: only these sides of a position are counted (and decide whether it is low value).
 * - `freshCount`: the newest positions are read on every run whatever they are worth, because a new launch starts
 *    with nothing on its quote side and gains it as it trades.
 * - A position with a failed read is left out of this run only and read again next run.
 */
async function sumUniV3PositionsLowValue({ api, project, key, nftAddress, positionIds, lockedOwner, whitelistedTokens = [], freshCount = 2000, groupSize = 5000, thresholdUSD, recheckSeconds }) {
  const { addUniV3LikePosition } = require('../unwrapLPs')
  if (!positionIds) positionIds = await getLockedPositionIds({ api, project, key, nftAddress, owner: lockedOwner })
  positionIds = positionIds.map(String)
  const whitelist = new Set()
  for (let i = 0; i < whitelistedTokens.length; i++) whitelist.add(whitelistedTokens[i].toLowerCase())
  const hasWhitelist = whitelist.size > 0
  const factory = await api.call({ target: nftAddress, abi: uniV3ABI.factory })

  const lowValue = await getLowValueCache({ api, project, key, thresholdUSD, recheckSeconds, checkpointEvery: groupSize })
  const firstFresh = Math.max(0, positionIds.length - freshCount)
  const freshSet = freshCount > 0 ? new Set(positionIds.slice(firstFresh)) : null
  const pending = freshCount > 0
    ? lowValue.filter(positionIds.slice(0, firstFresh)).concat(positionIds.slice(firstFresh))
    : lowValue.filter(positionIds)

  for (let offset = 0; offset < pending.length; offset += groupSize) {
    const group = pending.slice(offset, offset + groupSize)
    const groupLen = group.length
    const positions = await api.multiCall({ target: nftAddress, abi: uniV3ABI.positions, calls: group, permitFailure: true })
    const uniquePools = new Map()
    const posKeys = new Array(groupLen)
    const posToken0s = new Array(groupLen)
    const posToken1s = new Array(groupLen)
    for (let i = 0; i < groupLen; i++) {
      const position = positions[i]
      if (!position) continue
      const t0 = position.token0.toLowerCase()
      const t1 = position.token1.toLowerCase()
      const k = `${t0}-${t1}-${position.fee}`
      posKeys[i] = k
      posToken0s[i] = t0
      posToken1s[i] = t1
      if (!uniquePools.has(k)) uniquePools.set(k, position)
    }

    const poolCount = uniquePools.size
    let tickOf = null
    if (poolCount) {
      const poolKeysArr = new Array(poolCount)
      const poolCalls = new Array(poolCount)
      let pIdx = 0
      for (const [k, pos] of uniquePools) {
        poolKeysArr[pIdx] = k
        poolCalls[pIdx++] = { params: [pos.token0, pos.token1, pos.fee] }
      }
      const pools = await api.multiCall({ target: factory, abi: uniV3ABI.getPool, calls: poolCalls, permitFailure: true })
      const liveKeys = []
      const livePoolAddrs = []
      for (let i = 0; i < poolCount; i++) {
        const poolAddr = pools[i]
        if (poolAddr && poolAddr !== nullAddress) {
          liveKeys.push(poolKeysArr[i])
          livePoolAddrs.push(poolAddr)
        }
      }
      if (livePoolAddrs.length) {
        const slot0s = await api.multiCall({ abi: uniV3ABI.slot0, calls: livePoolAddrs, permitFailure: true })
        tickOf = new Map()
        for (let i = 0; i < liveKeys.length; i++) {
          if (slot0s[i]) tickOf.set(liveKeys[i], +slot0s[i].tick)
        }
      }
    }

    const results = []
    const freshResults = []
    for (let i = 0; i < groupLen; i++) {
      const position = positions[i]
      if (!position || !tickOf) continue
      const tick = tickOf.get(posKeys[i])
      if (tick === undefined) continue
      const id = group[i]
      const held = {}
      const token0 = posToken0s[i]
      const token1 = posToken1s[i]
      const allow0 = !hasWhitelist || whitelist.has(token0)
      const allow1 = !hasWhitelist || whitelist.has(token1)
      if (allow0 || allow1) {
        const add = (token, amount) => {
          if (amount < 1) return
          if (token === token0) {
            if (allow0) held[token0] = BigInt(Math.floor(amount)).toString()
          } else if (token === token1) {
            if (allow1) held[token1] = BigInt(Math.floor(amount)).toString()
          } else {
            const tok = token.toLowerCase()
            if (!hasWhitelist || whitelist.has(tok)) held[tok] = BigInt(Math.floor(amount)).toString()
          }
        }
        addUniV3LikePosition({ api: { add }, token0, token1, liquidity: position.liquidity, tickLower: +position.tickLower, tickUpper: +position.tickUpper, tick })
      }
      if (freshSet !== null && freshSet.has(id)) freshResults.push([id, held])
      else results.push([id, held])
    }
    lowValue.count(freshResults)
    await lowValue.record(results)
  }
  await lowValue.save()
}

module.exports = { getLowValueCache, sumTokensLowValue, sumOwnerTokensLowValue, sumUniV3PositionsLowValue }
