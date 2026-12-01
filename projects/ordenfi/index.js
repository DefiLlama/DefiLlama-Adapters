const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokens2 } = require('../helper/unwrapLPs')

// OrdenFiEscrow on Arc Mainnet (chainId 5042)
// Holds USDC and EURC locked in active AI-agent and autonomous task escrows.
const ORDENFI_ESCROW = '0x206ffcc9510E9ffF0F0262D2d7485D8Cc13f023F'

module.exports = {
  methodology: 'TVL is the total USDC and EURC locked in active OrdenFiEscrow contracts on Arc Network.',
  arc: {
    tvl: (api) => sumTokens2({
      api,
      owners: [ORDENFI_ESCROW],
      tokens: [ADDRESSES.arc.USDC, ADDRESSES.arc.EURC],
    }),
  },
}