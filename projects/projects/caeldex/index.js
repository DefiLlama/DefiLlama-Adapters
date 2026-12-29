const { getUniTVL } = require('../helper/unknownTokens')

const FACTORY = '0x28440DC34fEd2fa93BF7f4d818a33F791f59cFE8'

module.exports = {
  misrepresentedTokens: true,
  caelestium: {
    tvl: getUniTVL({
      factory: FACTORY,
      chain: 'caelestium',
      useDefaultCoreAssets: true,
    }),
  },
}
