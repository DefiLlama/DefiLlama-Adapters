const { uniV3Export } = require('../helper/uniswapV3')

module.exports = {
  methodology: 'TVL is the token balances of every Trench V3 (concentrated liquidity) pool created by the Trench V3 factory on PulseChain.',
  ...uniV3Export({
    pulse: {
      factory: '0xCAeF0a906F3323595A8faA14DF7eDee6F59220af',
      fromBlock: 26817525,
      blacklistedTokens: ['0x53f072edbd49eec60aa770c6ac1729c0d22e0f54'], // balanceOf always reverts
    },
  }),
}
