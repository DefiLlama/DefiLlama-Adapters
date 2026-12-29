const { getUniTVL } = require('../helper/unknownTokens')

const FACTORY = '0x28440DC34fEd2fa93BF7f4d818a33F791f59cFE8'
const WCAEL = '0xB4350ADd3Bf866b717207f4770A1d8ADd307ff66'
const BRIDGED_USDT = '0xbDf3024B7696e2c82F755FB854a7e78A762ac08D'

module.exports = {
  misrepresentedTokens: true,
  methodology: 'TVL is calculated by summing the liquidity reserves of all pairs deployed via the CaelDEX Factory contract on Caelestium Mainnet.',
  caelestium: {
    tvl: getUniTVL({
      factory: FACTORY,
      chain: 'caelestium',
      coreAssets: [
        WCAEL,
        BRIDGED_USDT,
      ],
    }),
  },
}
