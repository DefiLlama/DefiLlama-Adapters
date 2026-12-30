const { sumTokens2 } = require('../helper/unwrapLPs')

const VAULT = '0x551D70568c4D500598c809b5C1EF8372152e4D6d'
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'
const A_USDC = '0x4e65fE4DbA92790696d040ac24Aa414708F5c0AB'

module.exports = {
  doublecounted: true,
  methodology: 'TVL = USDC and aUSDC held by the Cairn ERC4626 vault on Base; aUSDC is supplied to Aave V3.',
  base: {
    tvl: async (api) => sumTokens2({ api, owners: [VAULT], tokens: [USDC, A_USDC] }),
  },
}
