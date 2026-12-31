const ADDRESSES = require('../coreAssets.json')

const uniswapAbi = require('../abis/uniswap')
const { getCache, setCache, } = require('../cache');
const { getLowValueCache } = require('./lowValue');
const { transformBalances, transformDexBalances, } = require('../portedTokens')
const { getCoreAssets, normalizeAddress, } = require('../tokenMapping')
const { sliceIntoChunks, sleep } = require('../utils')
const sdk = require('@defillama/sdk')

const cacheFolder = 'uniswap-forks'

function getUniTVL({ coreAssets: _coreAssets, blacklist = [], factory, blacklistedTokens,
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

  let updateCache = false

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
    blacklist = (blacklistedTokens || blacklist).map(i => normalizeAddress(i, chain))
    const key = `${factory}-${chain}`

    // keep this per call: one getUniTVL function can be shared by several chains
    const coreAssets = _coreAssets || (useDefaultCoreAssets ? getCoreAssets(chain) : undefined)
    const coreAssetsSet = new Set(coreAssets?.map(i => normalizeAddress(i, chain)))

    let cache = await _getCache(cacheFolder, key, api, factory)

    const _oldPairInfoLength = cache.pairs.length
    const length = await api.call({ abi: abi.allPairsLength, target: factory, })

    sdk.log(chain, ' No. of pairs: ', length)
    sdk.log('cached info', cache.pairs.length)
    const pairCalls = []
    for (let i = _oldPairInfoLength; i < length; i++)
      pairCalls.push(i)

    let calls
    if (queryBatched && pairCalls.length > queryBatched) {
      calls = []
      const batchedPairCalls = sliceIntoChunks(pairCalls, queryBatched)
      for (const batch of batchedPairCalls) {
        const res = await api.multiCall({ abi: abi.allPairs, calls: batch, target: factory })
        calls.push(...res)
        sdk.log(`fetched pairs ${calls.length}/${pairCalls.length}  ${((calls.length / pairCalls.length) * 100).toFixed(2)}%`)
        if (waitBetweenCalls) await sleep(waitBetweenCalls)
      }
    } else {
      calls = await api.multiCall({ abi: abi.allPairs, calls: pairCalls, target: factory })
    }

    let token0s, token1s
    if (queryBatched && calls.length > queryBatched) {
      token0s = []
      token1s = []
      const batchedCalls = sliceIntoChunks(calls, queryBatched)
      let done = 0
      for (const batch of batchedCalls) {
        const [t0, t1] = await Promise.all([
          api.multiCall({ abi: abi.token0, calls: batch }),
          api.multiCall({ abi: abi.token1, calls: batch }),
        ])
        token0s.push(...t0)
        token1s.push(...t1)
        done += batch.length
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
      if (queryBatched && calls.length > queryBatched) {
        symbols = []
        const batchedCalls = sliceIntoChunks(calls, queryBatched)
        for (const batch of batchedCalls) {
          symbols.push(...await api.multiCall({ abi: 'erc20:symbol', calls: batch }))
          if (waitBetweenCalls) await sleep(waitBetweenCalls)
        }
      } else {
        symbols = await api.multiCall({ abi: 'erc20:symbol', calls, })
      }
      cache.symbols = cache.symbols.concat(symbols)
    }

    cache.pairs = cache.pairs.concat(calls)
    cache.token0s = cache.token0s.concat(token0s)
    cache.token1s = cache.token1s.concat(token1s)

    updateCache = updateCache || cache.pairs.length > _oldPairInfoLength

    if (updateCache)
      await setCache(cacheFolder, key, cache)

    if (cache.pairs.length > length)
      cache.pairs = cache.pairs.slice(0, length)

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

      const indices = []
      for (let i = 0; i < cache.pairs.length; i++) {
        const pool = cache.pairs[i].toLowerCase()
        if (blacklistedPoolsSet.has(pool)) continue
        const t0 = cache.token0s[i].toLowerCase()
        const t1 = cache.token1s[i].toLowerCase()
        const isCore0 = coreSet.has(t0)
        const isCore1 = coreSet.has(t1)
        const isStable = hasStablePools && cache.symbols[i]?.startsWith(stablePoolSymbol)
        if (!isStable && !isCore0 && !isCore1) continue
        indices.push(i)
      }

      const firstFresh = Math.max(0, indices.length - freshCount)
      const older = indices.slice(0, firstFresh)
      const fresh = indices.slice(firstFresh)
      const freshSet = new Set(fresh.map(i => cache.pairs[i].toLowerCase()))
      const pendingSet = new Set(lowValue.filter(older.map(i => cache.pairs[i].toLowerCase())))
      const toRead = older.filter(i => pendingSet.has(cache.pairs[i].toLowerCase())).concat(fresh)

      for (const group of sliceIntoChunks(toRead, groupSize)) {
        let groupReserves
        if (fetchBalances) {
          const balCalls = []
          group.forEach(i => {
            balCalls.push({ target: cache.token0s[i], params: cache.pairs[i] })
            balCalls.push({ target: cache.token1s[i], params: cache.pairs[i] })
          })
          const bals = await api.multiCall({ abi: abi.balanceOf ?? 'erc20:balanceOf', calls: balCalls, permitFailure: true })
          groupReserves = group.map((_, idx) => {
            const b0 = bals[idx * 2]
            const b1 = bals[idx * 2 + 1]
            return b0 == null || b1 == null ? null : { _reserve0: b0, _reserve1: b1 }
          })
        } else {
          groupReserves = await api.multiCall({ abi: abi.getReserves, calls: group.map(i => cache.pairs[i]), permitFailure: true })
        }

        const results = []
        const freshResults = []
        group.forEach((i, idx) => {
          const dat = groupReserves[idx]
          if (!dat) return
          const pool = cache.pairs[i].toLowerCase()
          const t0 = cache.token0s[i].toLowerCase()
          const t1 = cache.token1s[i].toLowerCase()
          const isCore0 = coreSet.has(t0)
          const isCore1 = coreSet.has(t1)
          const isStable = hasStablePools && cache.symbols[i]?.startsWith(stablePoolSymbol)
          const held = {}
          if (isStable || (isCore0 && isCore1)) {
            if (!blacklistSet.has(t0)) held[t0] = String(dat._reserve0)
            if (!blacklistSet.has(t1)) held[t1] = String(dat._reserve1)
          } else if (isCore0) {
            held[t0] = (BigInt(dat._reserve0) * 2n).toString()
          } else if (isCore1) {
            held[t1] = (BigInt(dat._reserve1) * 2n).toString()
          }
          if (freshSet.has(pool)) freshResults.push([pool, held])
          else results.push([pool, held])
        })
        lowValue.count(freshResults)
        await lowValue.record(results)
        if (waitBetweenCalls) await sleep(waitBetweenCalls)
      }
      await lowValue.save()
      return api.getBalances()
    }

    let reserves = []
    if (queryBatched) {
      const batchedCalls = sliceIntoChunks(cache.pairs, queryBatched)
      let batchIdx = 0
      for (const calls of batchedCalls) {
        const res = await api.multiCall({ abi: abi.getReserves, calls, permitFailure, })
        if (memoryOptimization) {
          res.forEach((dat, i) => {
            if (!dat) return;
            const { _reserve0, _reserve1 } = dat
            const tokenIndex = batchIdx * queryBatched + i
            const pool = cache.pairs[tokenIndex].toLowerCase()
            if (blacklistedPoolsSet.has(pool)) return
            const token0 = cache.token0s[tokenIndex]
            const token1 = cache.token1s[tokenIndex]
            if (coreAssetsSet.has(token0.toLowerCase()))
              api.add(token0, [_reserve0, _reserve0])
            if (coreAssetsSet.has(token1.toLowerCase()))
              api.add(token1, [_reserve1, _reserve1])
          })
        } else
          reserves = reserves.concat(res)
        batchIdx++
        sdk.log(`fetched reserves batch ${batchIdx}/${batchedCalls.length} ${((batchIdx / batchedCalls.length) * 100).toFixed(2)}%`)
        if (waitBetweenCalls) await sleep(waitBetweenCalls)
      }
    } else if (fetchBalances) {
      const calls = []
      cache.pairs.forEach((owner, i) => {
        calls.push({ target: cache.token0s[i], params: owner })
        calls.push({ target: cache.token1s[i], params: owner })
      })
      const bals = await api.multiCall({ abi: abi.balanceOf ?? 'erc20:balanceOf', calls, permitFailure, })
      for (let i = 0; i < bals.length; i++) {
        reserves.push({ _reserve0: bals[i] ?? 0, _reserve1: bals[i + 1] ?? 0 })
        i++
      }
    } else
      reserves = await api.multiCall({ abi: abi.getReserves, calls: cache.pairs, permitFailure })

    if (memoryOptimization)
      return api.getBalances()

    const balances = {}
    if (coreAssets) {
      const data = []
      reserves.forEach((dat, i) => {

        const pool = cache.pairs[i].toLowerCase()

        if (blacklistedPoolsSet.has(pool)) {
          return
        }

        if (!dat) return;
        const { _reserve0, _reserve1 } = dat
        if (hasStablePools && cache.symbols[i].startsWith(stablePoolSymbol)) {
          sdk.log('found stable pool: ', stablePoolSymbol)
          sdk.util.sumSingleBalance(balances, cache.token0s[i], _reserve0)
          sdk.util.sumSingleBalance(balances, cache.token1s[i], _reserve1)
        } else {
          data.push({
            token0: cache.token0s[i],
            token1: cache.token1s[i],
            token1Bal: _reserve1,
            token0Bal: _reserve0,
          })
        }
      })
      return transformDexBalances({ balances, chain, data, coreAssets, blacklistedTokens: blacklist, skipUnknownTokens, })
    }

    const blacklistedSet = new Set(blacklist)
    reserves.forEach((dat, i) => {
      if (!dat) return
      const pool = cache.pairs[i].toLowerCase()
      if (blacklistedPoolsSet.has(pool)) return
      const { _reserve0, _reserve1 } = dat
      if (!blacklistedSet.has(cache.token0s[i].toLowerCase())) sdk.util.sumSingleBalance(balances, cache.token0s[i], _reserve0)
      if (!blacklistedSet.has(cache.token1s[i].toLowerCase())) sdk.util.sumSingleBalance(balances, cache.token1s[i], _reserve1)
    })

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
    if (cache.pairs) {
      for (let i = 0; i < cache.pairs.length; i++) {
        if (!cache.pairs[i]) {
          cache.pairs[i] = await api.call({ abi: abi.allPairs, target: factory, params: i })
          updateCache = true
        }
        let pair = cache.pairs[i]
        if (!cache.token0s[i]) {
          cache.token0s[i] = await api.call({ abi: abi.token0, target: pair })
          updateCache = true
        }
        if (!cache.token1s[i]) {
          cache.token1s[i] = await api.call({ abi: abi.token1, target: pair })
          updateCache = true
        }
      }
      // if (cache.pairs.includes(null) || cache.token0s.includes(null) || cache.token1s.includes(null))
      //   cache.pairs = undefined
    }

    if (!cache.pairs || (hasStablePools && (!cache.symbols || !cache.symbols.length))) {
      cache = {
        pairs: [],
        token0s: [],
        token1s: [],
        symbols: [],
      }
    }
    return cache
  }
}

module.exports = {
  getUniTVL
}