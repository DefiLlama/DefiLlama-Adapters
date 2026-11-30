const { sumTokensExport } = require('../helper/unwrapLPs')

const SLISBNB = '0xB0b84D294e0C75A6abe60171b70edEb2EFd14A1B'
const SLISBNB_PROVIDER = '0xfD31e1C5e5571f8E7FE318f80888C1e6da97819b'

module.exports = {
  methodology: 'slisBNB held by the Lista SlisBNBProvider and staked for Binance Launchpool eligibility. It is not collateral and borrows nothing. It was moved out of the Lista CDP on 2026-11-27, and the Lista CDP adapter no longer counts it.',
  start: '2026-11-27',
  bsc: {
    tvl: sumTokensExport({ owner: SLISBNB_PROVIDER, tokens: [SLISBNB] }),
  },
}
