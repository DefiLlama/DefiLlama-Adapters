const { addPoolBalances, isLaunchPool, start } = require('../comfy-launchpad/pools')

module.exports = {
  start,
  methodology: 'Tokens held by liquidity positions in Comfy\'s listed pairs, such as iAI/0G and USDZ/0G: the PancakeSwap Infinity pools on 0G that do not use Comfy\'s launch hook. Includes uncollected LP fees.',
  '0g': { tvl: (api) => addPoolBalances(api, (pool) => !isLaunchPool(pool)) },
}
