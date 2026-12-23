const { sumTokensExport } = require('../helper/unwrapLPs')

// Numo: cash-settled FX futures (cNGN, EURC, MXNB vs USDC) on Base, traded on an onchain order book.
// Every account's collateral sits in the margin engine's asset contracts.
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'
const CNGN = '0x46C85152bFe9f96829aA94755D9f915F9B10EF5F'
const EURC = '0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42'

const CASH = '0xA74E49b4Ed7cb176bc02ef4D8a1A3240C9aD4272'          // USDC cash asset (margin + variation margin)
const CNGN_ESCROW = '0x37c976bb5d4887a714ef19AF6B83e34fe2f37c98'   // cNGN collateral
const EURC_ESCROW = '0xfD2AFbF4eF6E7a7f34A04D16Ff6da249Ca086cD9'   // EURC collateral
const SPOT_WUSDC = '0x364058aFF6f36E01505fB2Cc870f8B6BD4835e84'    // spot market collateral (delisted, still withdrawable)
const SPOT_WCNGN = '0x9D806fD040a719D27a8E5E77dc5aE0ED1e089493'

module.exports = {
  methodology: 'USDC, cNGN and EURC deposited as collateral in the Numo margin engine (cash asset and collateral escrows) on Base.',
  start: '2026-07-15',
  base: {
    tvl: sumTokensExport({
      tokensAndOwners: [
        [USDC, CASH],
        [CNGN, CNGN_ESCROW],
        [EURC, EURC_ESCROW],
        [USDC, SPOT_WUSDC],
        [CNGN, SPOT_WCNGN],
      ],
    }),
  },
}
