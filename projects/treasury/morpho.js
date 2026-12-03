const sdk = require('@defillama/sdk')
const { treasuryExports } = require('../helper/treasury')

const DAO = '0xcBa28b38103307Ec8dA98377ffF9816C164f9AFa'
const MORPHO = '0x58D97B57BB95320F9a05dC918Aef65434969c2B2'

// Legacy MORPHO has no price, but the Wrapper below swaps it 1:1 for MORPHO in both directions (depositFor, withdrawTo),
// so the DAO's balance counts as MORPHO
// https://etherscan.io/address/0x9D03bb2092270648d7480049d0E58d2FcF0E5123#code
const LEGACY_MORPHO = '0x9994E35Db50125E0DF82e4c2dde62496CE330999'

async function legacyMorpho(api) {
  const balance = await api.call({ abi: 'erc20:balanceOf', target: LEGACY_MORPHO, params: DAO })
  api.add(MORPHO, balance)
  return api.getBalances()
}

const treasury = treasuryExports({
  ethereum: {
    owners: [DAO],
    ownTokens: [MORPHO],
  },
  base: {
    owners: [DAO],
    ownTokens: ['0xBAa5CC21fd487B8Fcc2F632f3F4E8D37262a0842'],
  },
})

treasury.ethereum.ownTokens = sdk.util.sumChainTvls([treasury.ethereum.ownTokens, legacyMorpho])

module.exports = treasury
