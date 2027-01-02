const ADDRESSES = require('../coreAssets.json')

const uniswapAbi = require('../abis/uniswap')
const { getCache, setCache, } = require('../cache');
const { getLowValueCache } = require('./lowValue');
const { transformBalances, transformDexBalances, } = require('../portedTokens')
const { getCoreAssets, normalizeAddress, } = require('../tokenMapping')
const { sleep } = require('../utils')
const sdk = require('@defillama/sdk')

const cacheFolder = 'uniswap-forks'

function appendArray(base, extra) {
  if (!extra.length) return base
  if (!base.length) return extra
  const baseLen = base.length
  const out = new Array(baseLen + extra.length)
  for (let i = 0; i < baseLen; i++) out[i] = base[i]
  for (let i = 0; i < extra.length; i++) out[baseLen + i] = extra[i]
  return out
}

function getUniTVL({ coreAssets: _coreAssets, blacklist: _blacklist = [], factory, blacklistedTokens,
  useDefaultCoreAssets = false,
  fetchBalances = false,
  abis = {},
  chain: _chain = 'ethereum',
  queryBatched = 0,
  waitBetweenCalls,
  hasStablePools = false,
  stablePoolSymbol = 'sAMM',
  permitFailure = false,
  skipUnknownTokens = false,
  memoryOptimization = false, // for factories with 100k+ pairs: sums core-asset reserves per batch at the latest block, needs queryBatched and timetravel: false on the adapter
  useLowValueCache = false, // caches low-value core-asset pairs for a week instead of calling getReserves on every run
  blacklistedPools = [],
}) {
  const blacklistedPoolsSet = new Set(blacklistedPools.map(i => i.toLowerCase()))

  const abi = { ...uniswapAbi, ...abis }

  const factoryTvlFunction = (factory) => async (api) => {
    let chain = api?.chain
    if (!chain)
      chain = _chain

    if (memoryOptimization) {
      if (!queryBatched)
        throw new Error("memoryOptimization requires queryBatched: reserves are summed per batch instead of being kept in memory")
      const sixHoursAgo = (Date.now() / 1e3) - 6 * 3600
      if (api.timestamp < sixHoursAgo)
        throw new Error("memoryOptimization mode only supports current TVL, historical refills are not supported (set timetravel: false on the adapter)")
      // always read the latest block: the sdk calls getBlock before every call once the timestamp is over 2h old,
      // and this run can take longer than that, so instead of resolving a block the timestamp is moved to now
      api.block = undefined
      api.getBlock = async () => { api.timestamp = Math.floor(Date.now() / 1e3) }
    }

    // console.log(await api.call({ target: factory, abi: 'address:factory' }))
    factory = normalizeAddress(factory, chain)
    const blacklist = (blacklistedTokens || _blacklist).map(i => normalizeAddress(i, chain))
    const key = `${factory}-${chain}`

    // keep this per call: one getUniTVL function can be shared by several chains
    const coreAssets = _coreAssets || (useDefaultCoreAssets ? getCoreAssets(chain) : undefined)
    const coreAssetsSet = new Set(coreAssets?.map(i => normalizeAddress(i, chain)))

    let { cache, cacheUpdated } = await _getCache(cacheFolder, key, api, factory)
    let updateCache = cacheUpdated

    const length = await api.call({ abi: abi.allPairsLength, target: factory, })
    if (cache.pairs.length > length) {
      // length can be lower on historical runs or lagging RPCs: save repairs to the full cache, then truncate in memory only
      if (updateCache) {
        await setCache(cacheFolder, key, cache)
        updateCache = false
      }
      cache.pairs.length = length
      if (cache.token0s && cache.token0s.length > length) cache.token0s.length = length
      if (cache.token1s && cache.token1s.length > length) cache.token1s.length = length
      if (cache.symbols && cache.symbols.length > length) cache.symbols.length = length
    }

    const _oldPairInfoLength = cache.pairs.length
    sdk.log(chain, ' No. of pairs: ', length)
    sdk.log('cached info', _oldPairInfoLength)

    const pairCount = Math.max(0, length - _oldPairInfoLength)
    let calls
    if (pairCount === 0) {
      calls = []
    } else if (queryBatched && pairCount > queryBatched) {
      calls = new Array(pairCount)
      let fetched = 0
      while (fetched < pairCount) {
        const batchLen = Math.min(queryBatched, pairCount - fetched)
        const batch = new Array(batchLen)
        const baseIdx = _oldPairInfoLength + fetched
        for (let j = 0; j < batchLen; j++) batch[j] = baseIdx + j
        const res = await api.multiCall({ abi: abi.allPairs, calls: batch, target: factory })
        if (!res || !res.length) break
        for (let j = 0; j < res.length; j++) calls[fetched + j] = res[j]
        fetched += res.length
        sdk.log(`fetched pairs ${fetched}/${pairCount}  ${((fetched / pairCount) * 100).toFixed(2)}%`)
        if (waitBetweenCalls) await sleep(waitBetweenCalls)
      }
      if (fetched !== pairCount) calls.length = fetched
    } else {
      const pairCalls = new Array(pairCount)
      for (let j = 0; j < pairCount; j++) pairCalls[j] = _oldPairInfoLength + j
      calls = await api.multiCall({ abi: abi.allPairs, calls: pairCalls, target: factory })
    }

    let token0s, token1s
    if (calls.length === 0) {
      token0s = []
      token1s = []
    } else if (queryBatched && calls.length > queryBatched) {
      token0s = new Array(calls.length)
      token1s = new Array(calls.length)
      for (let offset = 0; offset < calls.length; offset += queryBatched) {
        const batch = calls.slice(offset, offset + queryBatched)
        const [t0, t1] = await Promise.all([
          api.multiCall({ abi: abi.token0, calls: batch }),
          api.multiCall({ abi: abi.token1, calls: batch }),
        ])
        for (let j = 0; j < t0.length; j++) token0s[offset + j] = t0[j]
        for (let j = 0; j < t1.length; j++) token1s[offset + j] = t1[j]
        const done = offset + batch.length
        sdk.log(`fetched token info ${done}/${calls.length}  ${((done / calls.length) * 100).toFixed(2)}%`)
        if (waitBetweenCalls) await sleep(waitBetweenCalls)
      }
    } else {
      ;[token0s, token1s] = await Promise.all([
        api.multiCall({ abi: abi.token0, calls }),
        api.multiCall({ abi: abi.token1, calls }),
      ])
    }

    let symbols
    if (hasStablePools) {
      if (calls.length === 0) {
        symbols = []
      } else if (queryBatched && calls.length > queryBatched) {
        symbols = new Array(calls.length)
        for (let offset = 0; offset < calls.length; offset += queryBatched) {
          const batch = calls.slice(offset, offset + queryBatched)
          const res = await api.multiCall({ abi: 'erc20:symbol', calls: batch })
          for (let j = 0; j < res.length; j++) symbols[offset + j] = res[j]
          if (waitBetweenCalls) await sleep(waitBetweenCalls)
        }
      } else {
        symbols = await api.multiCall({ abi: 'erc20:symbol', calls, })
      }
    }

    if (calls.length) {
      cache.pairs = appendArray(cache.pairs, calls)
      cache.token0s = appendArray(cache.token0s, token0s)
      cache.token1s = appendArray(cache.token1s, token1s)
      if (hasStablePools) cache.symbols = appendArray(cache.symbols, symbols)
      updateCache = true
    }

    if (updateCache)
      await setCache(cacheFolder, key, cache)

    const pairLen = cache.pairs.length

    if (useLowValueCache && coreAssets && !memoryOptimization) {
      const lvOpts = typeof useLowValueCache === 'object' ? useLowValueCache : {}
      const freshCount = lvOpts.freshCount ?? 200
      const groupSize = queryBatched || 5000
      const checkpointEvery = lvOpts.checkpointEvery ?? 25000
      const blacklistSet = new Set(blacklist.map(i => i.toLowerCase()))
      const coreSet = new Set(coreAssets.map(i => i.toLowerCase()).filter(i => !blacklistSet.has(i)))
      const lowValue = await getLowValueCache({
        api,
        project: cacheFolder,
        key: `${key}-pairs`,
        thresholdUSD: lvOpts.thresholdUSD,
        recheckSeconds: lvOpts.recheckSeconds,
        checkpointEvery,
        ignoreUnpriced: true,
      })

      const hasBlacklistedPools = blacklistedPoolsSet.size > 0
      const indices = new Int32Array(pairLen)
      const flagsArr = new Uint8Array(pairLen)
      const poolKeys = new Array(pairLen)
      let indexCount = 0

      for (let i = 0; i < pairLen; i++) {
        const rawPool = cache.pairs[i]
        const rawT0 = cache.token0s[i]
        const rawT1 = cache.token1s[i]
        if (!rawPool || !rawT0 || !rawT1) continue
        if (hasBlacklistedPools && (blacklistedPoolsSet.has(rawPool) || blacklistedPoolsSet.has(rawPool.toLowerCase()))) continue
        const isCore0 = coreSet.has(rawT0) || coreSet.has(rawT0.toLowerCase())
        const isCore1 = coreSet.has(rawT1) || coreSet.has(rawT1.toLowerCase())
        const isStable = hasStablePools && Boolean(cache.symbols[i]?.startsWith(stablePoolSymbol))
        if (!isStable && !isCore0 && !isCore1) continue

        const t0 = isStable ? rawT0.toLowerCase() : null
        const t1 = isStable ? rawT1.toLowerCase() : null
        let flags = 0
        if (isCore0 || (isStable && !blacklistSet.has(t0))) flags |= 1
        if (isCore1 || (isStable && !blacklistSet.has(t1))) flags |= 2
        if (!isStable && isCore0 && !isCore1) flags |= 4
        if (!isStable && isCore1 && !isCore0) flags |= 8

        indices[indexCount] = i
        flagsArr[indexCount] = flags
        poolKeys[indexCount] = rawPool.toLowerCase()
        indexCount++
      }

      const firstFresh = Math.max(0, indexCount - freshCount)
      const olderKeys = poolKeys.slice(0, firstFresh)
      const freshSet = firstFresh < indexCount ? new Set(poolKeys.slice(firstFresh, indexCount)) : null
      const pendingSet = olderKeys.length ? new Set(lowValue.filter(olderKeys)) : null

      const toReadBuf = new Int32Array(indexCount)
      let toReadLen = 0
      if (pendingSet) {
        for (let k = 0; k < firstFresh; k++) {
          if (pendingSet.has(poolKeys[k])) toReadBuf[toReadLen++] = k
        }
      }
      for (let k = firstFresh; k < indexCount; k++) {
        toReadBuf[toReadLen++] = k
      }
      const toRead = toReadBuf.subarray(0, toReadLen)

      for (let offset = 0; offset < toReadLen; offset += groupSize) {
        const groupLen = Math.min(groupSize, toReadLen - offset)
        let groupReserves
        if (fetchBalances) {
          const balCalls = new Array(groupLen * 2)
          for (let j = 0; j < groupLen; j++) {
            const i = indices[toRead[offset + j]]
            balCalls[j * 2] = { target: cache.token0s[i], params: cache.pairs[i] }
            balCalls[j * 2 + 1] = { target: cache.token1s[i], params: cache.pairs[i] }
          }
          const bals = await api.multiCall({ abi: abi.balanceOf ?? 'erc20:balanceOf', calls: balCalls, permitFailure: true })
          groupReserves = new Array(groupLen)
          for (let j = 0; j < groupLen; j++) {
            const b0 = bals[j * 2]
            const b1 = bals[j * 2 + 1]
            groupReserves[j] = b0 == null || b1 == null ? null : { _reserve0: b0, _reserve1: b1 }
          }
        } else {
          const calls = new Array(groupLen)
          for (let j = 0; j < groupLen; j++) {
            calls[j] = cache.pairs[indices[toRead[offset + j]]]
          }
          groupReserves = await api.multiCall({ abi: abi.getReserves, calls, permitFailure: true })
        }

        const results = []
        const freshResults = []
        for (let j = 0; j < groupLen; j++) {
          const dat = groupReserves[j]
          if (!dat) continue
          const k = toRead[offset + j]
          const i = indices[k]
          const flags = flagsArr[k]
          const pool = poolKeys[k]
          const held = {}
          if (flags & 1) {
            const t0 = cache.token0s[i].toLowerCase()
            held[t0] = (flags & 4) ? (BigInt(dat._reserve0) * 2n).toString() : String(dat._reserve0)
          }
          if (flags & 2) {
            const t1 = cache.token1s[i].toLowerCase()
            held[t1] = (flags & 8) ? (BigInt(dat._reserve1) * 2n).toString() : String(dat._reserve1)
          }
          if (freshSet !== null && freshSet.has(pool)) freshResults.push([pool, held])
          else results.push([pool, held])
        }
        lowValue.count(freshResults)
        await lowValue.record(results)
        if (waitBetweenCalls) await sleep(waitBetweenCalls)
      }
      await lowValue.save()
      return api.getBalances()
    }

    let reserves = []
    if (queryBatched) {
      if (!memoryOptimization) reserves = new Array(pairLen)
      let reservesLen = 0
      let batchIdx = 0
      const totalBatches = Math.ceil(pairLen / queryBatched)
      for (let offset = 0; offset < pairLen; offset += queryBatched) {
        const calls = cache.pairs.slice(offset, offset + queryBatched)
        const res = await api.multiCall({ abi: abi.getReserves, calls, permitFailure, })
        if (memoryOptimization) {
          const batchBalances = Object.create(null)
          for (let i = 0; i < res.length; i++) {
            const dat = res[i]
            if (!dat) continue
            const { _reserve0, _reserve1 } = dat
            const tokenIndex = offset + i
            if (blacklistedPoolsSet.size && blacklistedPoolsSet.has(cache.pairs[tokenIndex].toLowerCase())) continue
            const token0 = cache.token0s[tokenIndex]
            const token1 = cache.token1s[tokenIndex]
            if ((coreAssetsSet.has(token0) || coreAssetsSet.has(token0.toLowerCase())) && _reserve0 && +_reserve0 !== 0) {
              try {
                const val = BigInt(_reserve0)
                batchBalances[token0] = batchBalances[token0] !== undefined ? batchBalances[token0] + val : val
              } catch {
                api.add(token0, [_reserve0, _reserve0])
              }
            }
            if ((coreAssetsSet.has(token1) || coreAssetsSet.has(token1.toLowerCase())) && _reserve1 && +_reserve1 !== 0) {
              try {
                const val = BigInt(_reserve1)
                batchBalances[token1] = batchBalances[token1] !== undefined ? batchBalances[token1] + val : val
              } catch {
                api.add(token1, [_reserve1, _reserve1])
              }
            }
          }
          for (const token in batchBalances) api.add(token, (batchBalances[token] * 2n).toString())
        } else {
          for (let i = 0; i < res.length; i++) reserves[reservesLen++] = res[i]
        }
        batchIdx++
        sdk.log(`fetched reserves batch ${batchIdx}/${totalBatches} ${((batchIdx / totalBatches) * 100).toFixed(2)}%`)
        if (waitBetweenCalls) await sleep(waitBetweenCalls)
      }
      if (!memoryOptimization && reservesLen !== pairLen) reserves.length = reservesLen
    } else if (fetchBalances) {
      const calls = new Array(pairLen * 2)
      for (let i = 0; i < pairLen; i++) {
        const owner = cache.pairs[i]
        calls[i * 2] = { target: cache.token0s[i], params: owner }
        calls[i * 2 + 1] = { target: cache.token1s[i], params: owner }
      }
      const bals = pairLen ? await api.multiCall({ abi: abi.balanceOf ?? 'erc20:balanceOf', calls, permitFailure, }) : []
      reserves = new Array(pairLen)
      for (let i = 0; i < pairLen; i++) {
        reserves[i] = { _reserve0: bals[i * 2] ?? 0, _reserve1: bals[i * 2 + 1] ?? 0 }
      }
    } else {
      reserves = pairLen ? await api.multiCall({ abi: abi.getReserves, calls: cache.pairs, permitFailure }) : []
    }

    if (memoryOptimization)
      return api.getBalances()

    const balances = {}
    if (coreAssets) {
      const hasBlacklistedPools = blacklistedPoolsSet.size > 0
      const data = new Array(reserves.length)
      let dataLen = 0
      for (let i = 0; i < reserves.length; i++) {
        const dat = reserves[i]
        if (!dat) continue

        if (hasBlacklistedPools && blacklistedPoolsSet.has(cache.pairs[i].toLowerCase())) {
          continue
        }

        const { _reserve0, _reserve1 } = dat
        if (hasStablePools && cache.symbols[i]?.startsWith(stablePoolSymbol)) {
          sdk.log('found stable pool: ', stablePoolSymbol)
          sdk.util.sumSingleBalance(balances, cache.token0s[i], _reserve0)
          sdk.util.sumSingleBalance(balances, cache.token1s[i], _reserve1)
        } else {
          data[dataLen++] = {
            token0: cache.token0s[i],
            token1: cache.token1s[i],
            token1Bal: _reserve1,
            token0Bal: _reserve0,
          }
        }
      }
      data.length = dataLen
      return transformDexBalances({ balances, chain, data, coreAssets, blacklistedTokens: blacklist, skipUnknownTokens, })
    }

    const blacklistedSet = blacklist.length ? new Set(blacklist) : null
    const hasBlacklistedPools = blacklistedPoolsSet.size > 0
    for (let i = 0; i < reserves.length; i++) {
      const dat = reserves[i]
      if (!dat) continue
      if (hasBlacklistedPools && blacklistedPoolsSet.has(cache.pairs[i].toLowerCase())) continue
      const { _reserve0, _reserve1 } = dat
      const t0 = cache.token0s[i]
      const t1 = cache.token1s[i]
      if (!blacklistedSet || !blacklistedSet.has(t0.toLowerCase())) sdk.util.sumSingleBalance(balances, t0, _reserve0)
      if (!blacklistedSet || !blacklistedSet.has(t1.toLowerCase())) sdk.util.sumSingleBalance(balances, t1, _reserve1)
    }

    return transformBalances(chain, balances)
  }

  if (Array.isArray(factory)) {
    return async (api) => {
      for (const f of factory) {
        const balances = await factoryTvlFunction(f)(api)
        // memoryOptimization / useLowValueCache write straight into api and return api.getBalances(), so adding it again would double count
        if (!memoryOptimization && !useLowValueCache) api.addBalances(balances)
      }
      return api.getBalances()
    }
  }

  return factoryTvlFunction(factory)

  async function _getCache(cacheFolder, key, api, factory) {
    let cache = await getCache(cacheFolder, key)
    if (!cache.pairs || (hasStablePools && (!cache.symbols || !cache.symbols.length))) {
      return {
        cache: {
          pairs: [],
          token0s: [],
          token1s: [],
          symbols: [],
        },
        cacheUpdated: false,
      }
    }

    let cacheUpdated = false
    const pairLen = cache.pairs.length
    let missingPairIndices = null
    let missingPairCount = 0
    for (let i = 0; i < pairLen; i++) {
      if (!cache.pairs[i]) {
        if (!missingPairIndices) missingPairIndices = new Array(pairLen - i)
        missingPairIndices[missingPairCount++] = i
      }
    }

    if (missingPairCount) {
      missingPairIndices.length = missingPairCount
      if (queryBatched && missingPairCount > queryBatched) {
        for (let offset = 0; offset < missingPairCount; offset += queryBatched) {
          const batch = missingPairIndices.slice(offset, offset + queryBatched)
          const res = await api.multiCall({ abi: abi.allPairs, calls: batch, target: factory })
          for (let j = 0; j < res.length; j++) {
            if (res[j]) {
              cache.pairs[batch[j]] = res[j]
              cacheUpdated = true
            }
          }
          if (waitBetweenCalls && offset + queryBatched < missingPairCount) await sleep(waitBetweenCalls)
        }
      } else {
        const res = await api.multiCall({ abi: abi.allPairs, calls: missingPairIndices, target: factory })
        for (let j = 0; j < res.length; j++) {
          if (res[j]) {
            cache.pairs[missingPairIndices[j]] = res[j]
            cacheUpdated = true
          }
        }
      }
    }

    if (!cache.token0s) cache.token0s = []
    if (!cache.token1s) cache.token1s = []
    let missingToken0Indices = null
    let missingToken0Targets = null
    let missingToken0Count = 0
    let missingToken1Indices = null
    let missingToken1Targets = null
    let missingToken1Count = 0
    for (let i = 0; i < pairLen; i++) {
      const pair = cache.pairs[i]
      if (!pair) continue
      const miss0 = !cache.token0s[i]
      const miss1 = !cache.token1s[i]
      if (miss0 || miss1) {
        if (miss0) {
          if (!missingToken0Indices) {
            const cap = pairLen - i
            missingToken0Indices = new Array(cap)
            missingToken0Targets = new Array(cap)
          }
          missingToken0Indices[missingToken0Count] = i
          missingToken0Targets[missingToken0Count++] = pair
        }
        if (miss1) {
          if (!missingToken1Indices) {
            const cap = pairLen - i
            missingToken1Indices = new Array(cap)
            missingToken1Targets = new Array(cap)
          }
          missingToken1Indices[missingToken1Count] = i
          missingToken1Targets[missingToken1Count++] = pair
        }
      }
    }

    if (missingToken0Count || missingToken1Count) {
      if (missingToken0Count) {
        missingToken0Indices.length = missingToken0Count
        missingToken0Targets.length = missingToken0Count
      }
      if (missingToken1Count) {
        missingToken1Indices.length = missingToken1Count
        missingToken1Targets.length = missingToken1Count
      }
      const maxMissing = Math.max(missingToken0Count, missingToken1Count)
      if (queryBatched && maxMissing > queryBatched) {
        for (let offset = 0; offset < maxMissing; offset += queryBatched) {
          const [t0, t1] = await Promise.all([
            offset < missingToken0Count
              ? api.multiCall({ abi: abi.token0, calls: missingToken0Targets.slice(offset, offset + queryBatched) })
              : [],
            offset < missingToken1Count
              ? api.multiCall({ abi: abi.token1, calls: missingToken1Targets.slice(offset, offset + queryBatched) })
              : [],
          ])
          for (let j = 0; j < t0.length; j++) {
            if (t0[j]) {
              cache.token0s[missingToken0Indices[offset + j]] = t0[j]
              cacheUpdated = true
            }
          }
          for (let j = 0; j < t1.length; j++) {
            if (t1[j]) {
              cache.token1s[missingToken1Indices[offset + j]] = t1[j]
              cacheUpdated = true
            }
          }
          if (waitBetweenCalls && offset + queryBatched < maxMissing) await sleep(waitBetweenCalls)
        }
      } else {
        const [t0, t1] = await Promise.all([
          missingToken0Count ? api.multiCall({ abi: abi.token0, calls: missingToken0Targets }) : [],
          missingToken1Count ? api.multiCall({ abi: abi.token1, calls: missingToken1Targets }) : [],
        ])
        for (let j = 0; j < t0.length; j++) {
          if (t0[j]) {
            cache.token0s[missingToken0Indices[j]] = t0[j]
            cacheUpdated = true
          }
        }
        for (let j = 0; j < t1.length; j++) {
          if (t1[j]) {
            cache.token1s[missingToken1Indices[j]] = t1[j]
            cacheUpdated = true
          }
        }
      }
    }

    return { cache, cacheUpdated }
  }
}

module.exports = {
  getUniTVL
}
