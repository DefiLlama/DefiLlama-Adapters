const { sumTokensExport } = require('../helper/unwrapLPs')
const ADDRESSES = require('../helper/coreAssets.json')

const ARIZAL_EXCHANGE = '0xdAafA03dE2D4aC854AbB7Ec7b3D05060F3f6cb3d'

module.exports = {
  methodology:
    'Total USDC collateral and open market escrow held in the immutable Arizal Exchange contract on Arbitrum One.',
  start: '2026-11-27',
  arbitrum: {
    tvl: sumTokensExport({
      owner: ARIZAL_EXCHANGE,
      tokens: [ADDRESSES.arbitrum.USDC_CIRCLE],
    }),
  },
}
