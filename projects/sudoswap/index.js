const { getLogs } = require('../helper/cache/getLogs')
const { getCache, setCache } = require('../helper/cache')
const { getLowValueCache } = require('../helper/cache/lowValue')
const { sliceIntoChunks } = require('../helper/utils')
const { nullAddress, } = require('../helper/unwrapLPs')

const MULTICALL3 = '0xcA11bde05977b3631167028862bE2a173976CA11'
const blacklistedNfts = new Set(['0x08142348e6bbf233002b81047bc2f27026af10a5'])
// the newest pools are read on every run whatever they hold: a pool is often created first and funded afterwards
const FRESH_POOLS = 200
const POOLS_PER_GROUP = 3000

// the subgraph (5ZEPsiros7UhV5noPBHHkzy1rfSBFRP2d2ghHZHHCugd) has no allocations anymore, so we compute TVL from onchain data
module.exports = {
  methodology: 'Sum up all the ETH & nfts in pools',
  ethereum: {
    tvl: async (api) => {
      const PairFactory = '0xb16c1342E617A5B6E4b631EB114483FDB289c0A4'
      const logs = await getLogs({
        api,
        target: PairFactory,
        topics: ['0xf5bdc103c3e68a20d5f97d2d46792d3fdddfa4efeb6761f8141e6a7b936ca66c'],
        eventAbi: 'event NewPair(address pool)',
        onlyArgs: true,
        fromBlock: 14645816,
      })
      const pools = logs.map(i => i.pool.toLowerCase())

      // the nft of a pool never changes: cache.nfts[i] is the nft of pools[i]
      const cache = await getCache('sudoswap-v1', api.chain)
      if (!cache.nfts) cache.nfts = []
      const missingPools = pools.slice(cache.nfts.length)
      const missingNfts = await api.multiCall({ abi: 'address:nft', calls: missingPools, permitFailure: true })
      // the list is positional, so it only grows up to the first pool that could not be read, the rest is read again next run
      const firstFailed = missingNfts.findIndex(nft => !nft)
      const readNfts = firstFailed === -1 ? missingNfts : missingNfts.slice(0, firstFailed)
      cache.nfts.push(...readNfts)
      if (readNfts.length > 0) await setCache('sudoswap-v1', api.chain, cache)

      const nftOf = {}
      const knownNft = new Set()
      pools.forEach((pool, i) => {
        const nft = cache.nfts[i]?.toLowerCase()
        if (!nft) return
        knownNft.add(pool)
        if (!blacklistedNfts.has(nft)) nftOf[pool] = nft
      })

      // ~33k pools, nearly all of them emptied long ago: a pool holding under $100 of ETH and priced nfts is stored with
      // what it held, counted from the store, and read again once a week (helper/cache/lowValue.js)
      const lowValue = await getLowValueCache({ api, project: 'sudoswap-v1', key: `${api.chain}-pools`, ignoreUnpriced: true, keepUnpriced: true, checkpointEvery: POOLS_PER_GROUP * 4 })
      const allPools = [...new Set(pools)]
      const firstFresh = Math.max(0, allPools.length - FRESH_POOLS)
      const freshSet = new Set(allPools.slice(firstFresh))
      const pending = lowValue.filter(allPools.slice(0, firstFresh)).concat(allPools.slice(firstFresh))
      api.log(`sudoswap-v1: ${allPools.length} pools, ${allPools.length - pending.length} counted from the low-value store, ${pending.length} to read`)

      for (const group of sliceIntoChunks(pending, POOLS_PER_GROUP)) {
        const withNft = group.filter(pool => nftOf[pool])
        const ethBalances = await api.multiCall({ target: MULTICALL3, abi: 'function getEthBalance(address) view returns (uint256)', calls: group, permitFailure: true })
        const nftBalances = await api.multiCall({ abi: 'erc20:balanceOf', calls: withNft.map(pool => ({ target: nftOf[pool], params: pool })), permitFailure: true })
        const nftBalanceOf = {}
        withNft.forEach((pool, i) => nftBalanceOf[pool] = nftBalances[i])

        const results = []
        const freshResults = []
        group.forEach((pool, i) => {
          const held = {}
          if (ethBalances[i] != null) held[nullAddress] = ethBalances[i]
          if (nftBalanceOf[pool] != null) held[nftOf[pool]] = nftBalanceOf[pool]
          // a pool with a failed read, or whose nft is not known yet, is counted with what was read and read again next run
          const complete = ethBalances[i] != null && (nftOf[pool] ? nftBalanceOf[pool] != null : knownNft.has(pool))
          if (!complete) Object.entries(held).forEach(([token, amount]) => api.add(token, amount))
          else if (freshSet.has(pool)) freshResults.push([pool, held])
          else results.push([pool, held])
        })
        lowValue.count(freshResults)
        await lowValue.record(results)
      }
      await lowValue.save()
    }
  }
}
