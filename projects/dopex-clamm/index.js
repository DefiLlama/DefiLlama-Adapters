const { getLogs } = require('../helper/cache/getLogs')
const { addUniV3LikePosition } = require('../helper/unwrapLPs')
const { solidityPackedKeccak256 } = require('ethers')

// Current CLAMM markets (https://clamm.stryke.xyz/en/earn), read from chain: option
// markets registered on the FeeStrategy, and the pool positions their handlers mint
const CURRENT = {
  robinhood: {
    feeStrategy: '0x56b8221882e4707f998f3e9717fbdfde628ed1b2', fromBlock: 65228887,
    handlers: [['0x67599652ec14f635837929b4c08b1adc10f83300', 65228887], ['0x02a81b0eb603d1e228c4f3e5ed756e8b6ee64f11', 68671942]],
  },
  arbitrum: {
    feeStrategy: '0x11d27d84e21dc88eb8c8aef3a1f9b869b5f95a87', fromBlock: 379445413,
    handlers: [['0x6f73afb6598d7a3881577f884f2e01574aefc373', 379716358]],
  },
}

// The legacy (Dopex V2) CLAMM markets on arbitrum, sonic, base, blast and mantle are no longer counted. They were read
// from Stryke subgraphs, which were removed on 2026-11-25. On chain, the Arbitrum handlers
// (0x29BbF7EbB9C5146c98851e76A5529985E4052116, 0x9ae336B61D7d2e19a47607f163A3fB0e46306b7b, 0x89ed51a5c586c3e1634a2de5542d037a74fcda38)
// had their pool positions emptied in early 2025: $1.37M on 2024-12-15, under $200 from 2025-03-01 on. The subgraph kept
// reporting the handlers' internal totalLiquidity, which never went down, so it overstated the TVL from then on.

const mintEvent = 'event LogMintPositionHandler((address pool,address hook,int24 tickLower,int24 tickUpper,uint128 liquidity) params,address context,uint256 amount0,uint256 amount1)'

async function tvl(api) {
  const { feeStrategy, fromBlock, handlers } = CURRENT[api.chain]
  const block = await api.getBlock()
  if (block < fromBlock) return
  const marketLogs = await getLogs({ api, target: feeStrategy, fromBlock, eventAbi: 'event OptionMarketRegistered(address optionMarket)', onlyArgs: true })
  const allMarkets = [...new Set(marketLogs.map(i => i.optionMarket))]
  const primePools = await api.multiCall({ abi: 'address:primePool', calls: allMarkets, permitFailure: true })
  const allCallAssets = await api.multiCall({ abi: 'address:callAsset', calls: allMarkets, permitFailure: true })
  const allPutAssets = await api.multiCall({ abi: 'address:putAsset', calls: allMarkets, permitFailure: true })
  const markets = allMarkets.map((market, i) => ({ market, pool: primePools[i], callAsset: allCallAssets[i], putAsset: allPutAssets[i] })).filter(m => m.pool && m.callAsset && m.putAsset)
  const pools = new Set(markets.map(m => m.pool.toLowerCase()))

  // each handler owns one pool position per tick range, shared by all hooks
  const positions = {}
  for (const [handler, handlerFromBlock] of handlers) {
    if (block < handlerFromBlock) continue
    const logs = await getLogs({ api, target: handler, fromBlock: handlerFromBlock, eventAbi: mintEvent, onlyArgs: true })
    logs.filter(({ params: p }) => pools.has(p.pool.toLowerCase())).forEach(({ params: p }) => {
      const key = solidityPackedKeccak256(['address', 'int24', 'int24'], [handler, p.tickLower, p.tickUpper])
      positions[p.pool.toLowerCase() + key] = { pool: p.pool, key, tickLower: Number(p.tickLower), tickUpper: Number(p.tickUpper) }
    })
  }
  const rows = Object.values(positions)
  const uniquePools = [...new Set(rows.map(p => p.pool))]
  const liquidity = await api.multiCall({ abi: 'function positions(bytes32) view returns (uint128 liquidity)', calls: rows.map(p => ({ target: p.pool, params: [p.key] })), permitFailure: true })
  const slot0 = await api.multiCall({ abi: 'function slot0() view returns (uint160 sqrtPriceX96, int24 tick)', calls: uniquePools, permitFailure: true })
  const token0 = await api.multiCall({ abi: 'address:token0', calls: uniquePools, permitFailure: true })
  const token1 = await api.multiCall({ abi: 'address:token1', calls: uniquePools, permitFailure: true })
  rows.forEach((p, i) => {
    const j = uniquePools.indexOf(p.pool)
    if (liquidity[i] == null || !slot0[j] || !token0[j] || !token1[j]) return
    addUniV3LikePosition({ api, token0: token0[j], token1: token1[j], liquidity: Number(liquidity[i]), tickLower: p.tickLower, tickUpper: p.tickUpper, tick: Number(slot0[j].tick) })
  })
  // option markets hold the liquidity taken out of the pools for open options
  return api.sumTokens({ ownerTokens: markets.map(m => [[m.callAsset, m.putAsset], m.market]) })
}

module.exports = {
  doublecounted: true, // tokens are stored in UNI-V3 pools,
  methodology: 'Value of Stryke liquidity positions across supported chains. Robinhood and Arbitrum markets count the AMM positions owned by their handlers, plus assets held by registered option markets. The underlying LP assets overlap with their AMM listings.',
  arbitrum: { tvl },
  robinhood: { start: '2026-09-17', tvl },
  // legacy-only chains, kept for their history
  sonic: { tvl: () => ({}) },
  base: { tvl: () => ({}) },
  blast: { tvl: () => ({}) },
  mantle: { tvl: () => ({}) },
}
