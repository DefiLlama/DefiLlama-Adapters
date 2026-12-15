const { uniV4HookOnChainExport } = require('../helper/uniswapV4')

const QUADRA_HOOK = '0x0d9ddcc907658e3c61318d0f979f978e600aa880'

module.exports = {
  doublecounted: true,
  start: '2026-10-22',
  methodology: 'Counts liquidity in Uniswap v4 pools deployed through the Quadra v3 launchpad hook on Base, reconstructed on-chain from tick liquidity and current price via StateView. Positions sit in the Uniswap v4 PoolManager, so TVL is marked doublecounted.',
  base: { tvl: uniV4HookOnChainExport({ hook: QUADRA_HOOK }) },
}