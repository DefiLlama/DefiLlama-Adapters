const { uniV4HookOnChainExport } = require('../helper/uniswapV4')

const XTRAHYPE_HOOK = '0xA38Bd13327A704cf2e48f7B2b27d6a7A20e42080'

module.exports = {
  doublecounted: true,
  methodology: 'Value locked in Uniswap v4 pools using the Xtrahype hook on Elysium, reconstructed on-chain from pool tick liquidity via StateView.',
  elysium: { tvl: uniV4HookOnChainExport({ hook: XTRAHYPE_HOOK, includeHookBalances: true }) },
}
