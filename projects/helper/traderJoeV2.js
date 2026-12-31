const { getCache, setCache } = require("./cache")
const { getLowValueCache } = require("./cache/lowValue")
const { sliceIntoChunks } = require("./utils")

const abis = {
  v1: {
    getLBPairAtIndex: 'getLBPairAtIndex',
    getTokenX: 'address:getTokenX',
    getTokenY: 'address:getTokenY',
  },
  lb: {
    getLBPairAtIndex: 'allLBPairs',
    getTokenX: 'address:tokenX',
    getTokenY: 'address:tokenY',
  }
}

const FRESH_PAIRS = 100
const GROUP_SIZE = 2000

function joeV2Export(config) {
  const exports = {
    methodology: 'We count the token balances in in different liquidity book contracts',
  }

  Object.keys(config).forEach(chain => {
    let factory = config[chain]
    let factories = []
    if (typeof factory !== 'string') {
      if (factory.factories)
        factories = factory.factories
    }

    const getFactoryTvl = async (api, factory) => {

      let abi = abis.v1
      let blacklistedTokens = []

      if (typeof factory !== 'string') {
        blacklistedTokens = factory.blacklistedTokens || []
        if (factory.isLb) abi = abis.lb
        factory = factory.factory
      }

      const blacklistSet = new Set(blacklistedTokens.map(t => t.toLowerCase()))
      const cacheKey = `${api.chain}-${factory.toLowerCase()}`
      const isCurrentRun = !api.timestamp || api.timestamp > Math.floor(Date.now() / 1000) - 3600
      const cache = isCurrentRun ? await getCache('traderjoe-v2', cacheKey) : {}
      let pools = Array.isArray(cache?.pools) ? cache.pools : []
      let tokenA = Array.isArray(cache?.tokenA) ? cache.tokenA : []
      let tokenB = Array.isArray(cache?.tokenB) ? cache.tokenB : []
      if (tokenA.length !== pools.length || tokenB.length !== pools.length) {
        pools = []; tokenA = []; tokenB = []
      }

      const length = +(await api.call({ target: factory, abi: 'uint256:getNumberOfLBPairs' }))
      if (pools.length > length) {
        pools = pools.slice(0, length)
        tokenA = tokenA.slice(0, length)
        tokenB = tokenB.slice(0, length)
      } else if (pools.length < length) {
        const newIndices = Array.from({ length: length - pools.length }, (_, i) => i + pools.length)
        const newPools = await api.multiCall({ target: factory, abi: `function ${abi.getLBPairAtIndex}(uint256) view returns (address)`, calls: newIndices })
        const [newTokenA, newTokenB] = await Promise.all([
          api.multiCall({ abi: abi.getTokenX, calls: newPools, permitFailure: true }),
          api.multiCall({ abi: abi.getTokenY, calls: newPools, permitFailure: true }),
        ])
        pools = pools.concat(newPools)
        tokenA = tokenA.concat(newTokenA)
        tokenB = tokenB.concat(newTokenB)
        if (isCurrentRun) await setCache('traderjoe-v2', cacheKey, { pools, tokenA, tokenB })
      }

      const lowValue = await getLowValueCache({ api, project: 'traderjoe-v2', key: cacheKey, checkpointEvery: GROUP_SIZE, ignoreUnpriced: true })
      const firstFresh = Math.max(0, pools.length - FRESH_PAIRS)
      const indices = Array.from({ length: pools.length }, (_, i) => i)
      const older = indices.slice(0, firstFresh)
      const fresh = indices.slice(firstFresh)
      const pendingSet = new Set(lowValue.filter(older.map(i => pools[i].toLowerCase())))
      const toRead = older.filter(i => pendingSet.has(pools[i].toLowerCase())).concat(fresh)

      for (const group of sliceIntoChunks(toRead, GROUP_SIZE)) {
        const calls = []
        const callMeta = []
        group.forEach((poolIdx, gIdx) => {
          const pool = pools[poolIdx]
          const tA = tokenA[poolIdx]?.toLowerCase()
          const tB = tokenB[poolIdx]?.toLowerCase()
          if (tA && !blacklistSet.has(tA)) { calls.push({ target: tA, params: pool }); callMeta.push([gIdx, tA]) }
          if (tB && tB !== tA && !blacklistSet.has(tB)) { calls.push({ target: tB, params: pool }); callMeta.push([gIdx, tB]) }
        })
        const balances = calls.length ? await api.multiCall({ abi: 'erc20:balanceOf', calls, permitFailure: true }) : []
        const heldByGroup = group.map(() => ({}))
        const failed = new Set()
        balances.forEach((bal, i) => {
          const [gIdx, token] = callMeta[i]
          if (bal == null) failed.add(gIdx)
          else heldByGroup[gIdx][token] = bal
        })
        const results = []
        group.forEach((poolIdx, gIdx) => {
          if (failed.has(gIdx)) Object.entries(heldByGroup[gIdx]).forEach(([t, v]) => api.add(t, v))
          else results.push([pools[poolIdx].toLowerCase(), heldByGroup[gIdx]])
        })
        await lowValue.record(results)
      }
      await lowValue.save()
      return api.getBalances()
    }


    exports[chain] = {
      tvl: async (api) => {
        if (Array.isArray(factories) && factories.length > 0) {
          for (const f of factories) {
            await getFactoryTvl(api, f)
          }
        } else {
          await getFactoryTvl(api, factory)
        }
      }
    }
  })

  return exports
}


module.exports = {
  joeV2Export,
}
