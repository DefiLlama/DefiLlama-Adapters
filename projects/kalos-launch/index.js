const ADDRESSES = require('../helper/coreAssets.json')
const { getLogs2 } = require('../helper/cache/getLogs')
const { addUniV4PoolReserves } = require('../helper/uniswapV4')
const { sumTokens2 } = require('../helper/unwrapLPs')

// Kalos Launch (https://m.kalos.fun): Kalos's coin launchpad. Every coin trades in one Uniswap v4 pool per chain, against
// the chain's native coin or USDC, and every such pool carries the Kalos Launch hook. The hook refuses any pool it did
// not open itself (beforeInitialize always reverts) and opens pools only for the Kalos Launch factory, so every pool in
// its PoolCreated logs is a Kalos Launch pool; no pool is hardcoded. Hook and factory have the same address on every
// chain. Hook source: https://github.com/fugakux/kalos-launch-hook
const HOOK = '0x9Ab821DF794d93F985bbA88691684EC4234B65CF' // KalosLaunchHook
const FACTORY = '0x1331Ede3432dD5E71a0E84921541951624Bad62E' // KalosLaunchFactory: holds what buyers deposit for launch co-buys
const TICK_SPACING = 200 // every Kalos Launch pool: dynamic-fee key, tick spacing 200

// fromBlock: at or before the hook's deployment on that chain. stateView: Uniswap's v4 StateView.
const config = {
  elysium: { fromBlock: 18426254, stateView: '0x27eD73aE0652fdCf71d6793412A7525f32bE9dfE', pairs: [ADDRESSES.null, ADDRESSES.elysium.USDC] },
  robinhood: { fromBlock: 131375003, stateView: '0xF3334192D15450CdD385c8B70e03f9A6bD9E673b', pairs: [ADDRESSES.null] },
  bsc: { fromBlock: 137745959, stateView: '0xd13Dd3D6E93f276FAfc9Db9E6BB47C1180aeE0c4', pairs: [ADDRESSES.null, ADDRESSES.bsc.USDC] },
  base: { fromBlock: 66810810, stateView: '0xA3c0c9b65baD0b08107Aa264b0f3dB444b867A71', pairs: [ADDRESSES.null, ADDRESSES.base.USDC] },
  hyperliquid: { fromBlock: 53167292, stateView: '0x1656326235cb9E34Cb58CaDe53AE30789AB32A1A', pairs: [ADDRESSES.null, ADDRESSES.hyperliquid.USDC] },
}

const poolCreatedAbi = 'event PoolCreated(bytes32 indexed id, address indexed coin, address indexed factory, address pair, uint160 sqrtPriceX96, uint8 tier, uint24 fee, uint24 protocolFee, uint24 antiSnipeFee, uint16 antiSnipeSeconds, address[] recipients, uint16[] shares)'

async function tvl(api) {
  const { fromBlock, stateView, pairs } = config[api.chain]
  const logs = await getLogs2({ api, target: HOOK, eventAbi: poolCreatedAbi, fromBlock })
  const coins = new Set()
  const pools = logs.map(({ id, coin, pair }) => {
    coins.add(coin.toLowerCase())
    // v4 sorts the key's currencies by address (the native coin, address 0, is always currency0)
    const [token0, token1] = BigInt(coin) < BigInt(pair) ? [coin, pair] : [pair, coin]
    return { id, token0, token1, spacing: TICK_SPACING }
  })
  await addUniV4PoolReserves({ api, pools, stateView })
  // Only the pair side (native coin or USDC) is counted. The other side is the launched coin's own supply, seeded by the
  // hook as one locked single-sided position: it is not deposited value.
  coins.forEach((coin) => api.removeTokenBalance(coin))

  // buyers' deposits waiting in the factory for launch co-buys (native coin, and the pair tokens for USDC pairs)
  return sumTokens2({ api, owner: FACTORY, tokens: pairs })
}

module.exports = {
  doublecounted: true, // the pools live in the Uniswap v4 PoolManager, which uniswap-v4 also counts
  methodology: 'Counts the native coin and USDC in Kalos Launch pools, the Uniswap v4 pools that carry the Kalos Launch hook (found from the hook\'s PoolCreated events; their reserves are rebuilt on chain from tick liquidity and the current price via StateView), plus buyers\' deposits held by the Kalos Launch factory for launch co-buys. The launched coins\' own supply, seeded by the hook as a locked single-sided position, and fees not yet claimed are not counted. The pools sit in the Uniswap v4 PoolManager, so the TVL is double counted with Uniswap v4.',
  start: '2026-12-06',
}

Object.keys(config).forEach((chain) => {
  module.exports[chain] = { tvl }
})
