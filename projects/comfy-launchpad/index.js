const { addPoolBalances, isLaunchPool, start } = require('./pools')

module.exports = {
  start,
  methodology: 'Tokens held by liquidity positions in Comfy launch pools: the PancakeSwap Infinity pools on 0G that use Comfy\'s launch hook, one per launched token, each paired with native 0G. Launched tokens count only where DefiLlama has a price. Includes uncollected LP fees.',
  '0g': { tvl: (api) => addPoolBalances(api, isLaunchPool) },
}
