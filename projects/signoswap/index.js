const { getUniTVL } = require('../helper/unknownTokens');

module.exports = {
  misrepresentedTokens: true,
  methodology:
    'Counts the liquidity locked across all Uniswap V2 pairs created by the SignoSwap Factory on Polygon PoS.',
  polygon: {
    tvl: getUniTVL({
      factory: '0x0a7F2c973A3d4f26abE9375F4dCDd862ff33e0EE',
      useDefaultCoreAssets: true,
    }),
  },
};
