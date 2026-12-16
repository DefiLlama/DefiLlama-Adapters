const { sumTokensExport, nullAddress } = require('../helper/unwrapLPs')
const ADDRESSES = require('../helper/coreAssets.json')

const VAULT = '0x5754DD4F358fD70dfD59F2522e924CaA09F62488'

module.exports = {
  methodology:
    'TVL is the ETH, USDC, and DAI balance of the StrictlySave TimeLockVault on Base. Tokens stay in the vault until each named savings vault unlocks.',
  base: {
    tvl: sumTokensExport({
      owner: VAULT,
      tokens: [nullAddress, ADDRESSES.base.USDC, ADDRESSES.base.DAI],
    }),
  },
}
