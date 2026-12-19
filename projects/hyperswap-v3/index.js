const { uniV3Export } = require('../helper/uniswapV3')

module.exports = uniV3Export({
  hyperliquid: {
    factory: '0xB1c0fa0B789320044A6F623cFe5eBda9562602E3',
    fromBlock: 15337,
  },
})

module.exports.methodology = 'Counts the token balances held by every HyperSwap V3 concentrated-liquidity pool on Hyperliquid. Pools are discovered from PoolCreated events emitted by the HyperSwap V3 factory.'
