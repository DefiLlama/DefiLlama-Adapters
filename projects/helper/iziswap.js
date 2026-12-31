const { getCache, setCache, } = require('../helper/cache')
const { getLowValueCache } = require('../helper/cache/lowValue')
const { sliceIntoChunks, sleep } = require('../helper/utils')
const ADDRESSES = require('../helper/coreAssets.json')

const FRESH_POOLS = 50

function iziswapExport({ poolHelpers, blacklistedTokens = [], blacklistedPools = [], }) {
  return async (api) => {
    const isMerlin = api.chain === 'merlin'
    const blacklistSet = new Set(blacklistedTokens.map(t => t.toLowerCase()))
    const blacklistedPoolSet = new Set(blacklistedPools.map(p => p.toLowerCase()))
    const chunkSize = 10

    for (const manager of poolHelpers) {
      let foundLastPool = false
      const poolMetaData = []
      const key = `${api.chain}-${manager}`
      const { allPools = [], allPoolMetas = [], } = (await getCache('iziswap', key) ?? {})
      const prevLen = allPools.length
      let i = allPools.length + 1
      do {
        const calls = []
        for (let j = i; j < i + chunkSize; j++)
          calls.push(j)
        i += chunkSize
        const poolMetas = await api.multiCall({ target: manager, abi: abi.poolMetas, calls, })
        for (const output of poolMetas) {
          if (output.tokenX === ADDRESSES.null && output.fee === '0') {
            foundLastPool = true
            break;
          }
          poolMetaData.push(output)
        }
      } while (!foundLastPool)

      if (poolMetaData.length) {
        const poolCalls = poolMetaData.map(i => ({ params: [i.tokenX, i.tokenY, i.fee] }))
        const pools = await api.multiCall({ target: manager, abi: abi.pool, calls: poolCalls, })
        allPools.push(...pools)
        allPoolMetas.push(...poolMetaData.map(i => ({ tokenX: i.tokenX, tokenY: i.tokenY })))
      }
      if (allPools.length > prevLen)
        await setCache('iziswap', key, { allPools, allPoolMetas, })

      const lowValue = await getLowValueCache({ api, project: 'iziswap', key, checkpointEvery: isMerlin ? 50 : 1000, ignoreUnpriced: true })
      const validIndices = []
      for (let idx = 0; idx < allPools.length; idx++) {
        const pool = allPools[idx]?.toLowerCase()
        if (!pool || blacklistedPoolSet.has(pool)) continue
        validIndices.push(idx)
      }
      const firstFresh = Math.max(0, validIndices.length - FRESH_POOLS)
      const older = validIndices.slice(0, firstFresh)
      const fresh = validIndices.slice(firstFresh)
      const pendingSet = new Set(lowValue.filter(older.map(idx => allPools[idx].toLowerCase())))
      const toRead = older.filter(idx => pendingSet.has(allPools[idx].toLowerCase())).concat(fresh)

      const groupSize = isMerlin ? 5 : 500
      for (const group of sliceIntoChunks(toRead, groupSize)) {
        const calls = []
        const callMeta = []
        group.forEach((poolIdx, gIdx) => {
          const pool = allPools[poolIdx]
          const tX = allPoolMetas[poolIdx].tokenX?.toLowerCase()
          const tY = allPoolMetas[poolIdx].tokenY?.toLowerCase()
          if (tX && !blacklistSet.has(tX)) { calls.push({ target: tX, params: pool }); callMeta.push([gIdx, tX]) }
          if (tY && tY !== tX && !blacklistSet.has(tY)) { calls.push({ target: tY, params: pool }); callMeta.push([gIdx, tY]) }
        })
        const balances = calls.length ? await api.multiCall({ abi: 'erc20:balanceOf', calls, permitFailure: true }) : []
        const heldByGroup = group.map(() => ({}))
        const failed = new Set()
        balances.forEach((bal, idx) => {
          const [gIdx, token] = callMeta[idx]
          if (bal == null) failed.add(gIdx)
          else heldByGroup[gIdx][token] = bal
        })
        const results = []
        group.forEach((poolIdx, gIdx) => {
          if (failed.has(gIdx)) Object.entries(heldByGroup[gIdx]).forEach(([t, v]) => api.add(t, v))
          else results.push([allPools[poolIdx].toLowerCase(), heldByGroup[gIdx]])
        })
        await lowValue.record(results)
        if (isMerlin) await sleep(1000)
      }
      await lowValue.save()
    }

    return api.getBalances()
  }
}

const abi = {
  liquidities: "function liquidities(uint256) view returns (int24 leftPt, int24 rightPt, uint128 liquidity, uint256 lastFeeScaleX_128, uint256 lastFeeScaleY_128, uint256 remainTokenX, uint256 remainTokenY, uint128 poolId)",
  liquidityNum: "uint256:liquidityNum",
  pool: "function pool(address tokenX, address tokenY, uint24 fee) view returns (address)",
  poolMetas: "function poolMetas(uint128) view returns (address tokenX, address tokenY, uint24 fee)",
}

module.exports = {
  iziswapExport
}