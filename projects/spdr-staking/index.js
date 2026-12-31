// SPDR single staking on Solana. Every stake keeps its SPDR in its own token account (the associated token account of
// its 98-byte stake account); the pool's shared vault holds stakes made before that change. The pool holds only SPDR,
// so it counts under staking and tvl is empty.
const { sumTokens2, getAssociatedTokenAddress } = require('../helper/solana')
const { svm } = require('@defillama/sdk').chains

const PROGRAM_ID = 'CarbeVCzypPEbtPJsdCboEkqxYxqT75nmhNUNBtyNPiz'
const SPDR = 'SPDRqi64yCd5seujmhHs6sdzCkkS5BqgJ4BN3arDDWA'
const SHARED_VAULT = '6tRLGVKnydtcaWtoikmPfTyxjgdkNY7iV3kj95eDGiUM' // shared vault of pool H9NeGHkYqsLyCcPYLufSAGYBpCE4yBrL368ufNbxZHsX
const STAKE_SIZE = 98

async function staking(api) {
  const stakes = await svm.getProgramAccounts({ chain: api.chain, programId: PROGRAM_ID, filters: [{ dataSize: STAKE_SIZE }], dataSlice: { offset: 0, length: 0 } })
  const tokenAccounts = [SHARED_VAULT, ...stakes.map(({ pubkey }) => getAssociatedTokenAddress(SPDR, pubkey))]
  return sumTokens2({ api, tokenAccounts })
}

module.exports = {
  timetravel: false,
  methodology: 'Staking counts the SPDR held by the SPDR single staking pool on Solana: the token account of every stake plus the pool\'s shared vault. The pool holds only SPDR, so TVL is empty.',
  solana: {
    tvl: () => ({}),
    staking,
  },
}
