const { sumTokensExport, nullAddress } = require('../helper/sumTokens')

const VAULTS = [
  '0xE7D7A47f5b09daD7836AA3bBB4Bbacd85D46e855', // SMARTT Vault V2
  '0x8376018fbe85366d356F60e41cC9ab3E407F934a', // SMARTT Vault V1
]

module.exports = {
  methodology: 'TVL is the ETH held by the SMARTT Vault contracts (V1 and V2), including the protected reserve that only pays withdrawals. ETH sent out to the managers for trading is not counted until it is returned to the contracts.',
  ethereum: {
    tvl: sumTokensExport({ owners: VAULTS, tokens: [nullAddress] }),
  },
}
