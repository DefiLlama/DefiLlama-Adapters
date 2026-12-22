const ADDRESSES = require('../helper/coreAssets.json')
const { treasuryExports } = require('../helper/treasury')

const TREASURY = '0xf7A58B05e8Ba4fDF769b5D01ee0917871210a82b' // Safe, shown on https://perpium.xyz/treasury
const PERP = '0x231e303Fc99f8Ff35fb089c707981e3767d4E6B7'

module.exports = treasuryExports({
  elysium: {
    tokens: [
      ADDRESSES.null, // HYPE
      ADDRESSES.elysium.WHYPE,
      ADDRESSES.elysium.kHYPE,
      ADDRESSES.elysium.USDC,
      '0xe45a355d9e9cAd2aD85F2d03E3eE3102A036acF0', // KNTQ
    ],
    owners: [TREASURY],
    ownTokens: [PERP],
  },
})
