const { getUniTVL } = require('../helper/unknownTokens')

// SpaceSwap Uniswap V2 factory on Flare, deployed in block 76167370 (2026-12-05 20:58:58 UTC).
// The previous custom diamond factory 0x04b5A9533aCE70f4Be7b8fc262659ecd3b3544d4 is retired and is not counted.
const FACTORY = '0xa920d30743393Ea820f7fdB0399e57dB43B7B19B'

module.exports = {
  methodology: 'TVL is the sum of getReserves() for every pair created by the SpaceSwap Uniswap V2 factory on Flare (0xa920d30743393Ea820f7fdB0399e57dB43B7B19B). FTSO LP rewards are held in a separate rewardReserve and are not included in trading reserves or TVL. The previous custom factory is retired and is not counted.',
  misrepresentedTokens: true,
  flare: {
    tvl: getUniTVL({ factory: FACTORY, useDefaultCoreAssets: true }),
  },
}
