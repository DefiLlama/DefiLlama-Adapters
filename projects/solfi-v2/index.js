const { PublicKey } = require('@solana/web3.js')
const { getConnection, sumTokens2 } = require('../helper/solana')

const PROGRAM_ID = new PublicKey('SV2EYYJyRz2YhfXwXnhNAevDEui5Q6yrfyo13WtupPF')

// Pool accounts are 1,728 bytes. The two vault public keys are stored consecutively:
// token vault 0 at bytes 120-151 and token vault 1 at bytes 152-183 (the same layout as BisonFi).
const POOL_SIZE = 1728
const VAULTS_OFFSET = 120

async function tvl(api) {
  const pools = await getConnection().getProgramAccounts(PROGRAM_ID, {
    filters: [{ dataSize: POOL_SIZE }],
    dataSlice: { offset: VAULTS_OFFSET, length: 64 },
  })
  const tokenAccounts = pools.flatMap(({ account }) => [
    new PublicKey(account.data.subarray(0, 32)).toBase58(),
    new PublicKey(account.data.subarray(32, 64)).toBase58(),
  ])
  // some pools keep closed vaults; skip them instead of failing the whole run
  return sumTokens2({ api, tokenAccounts, allowError: true })
}

module.exports = {
  timetravel: false,
  methodology:
    'TVL is the value of the two SPL Token or Token-2022 vaults recorded in every SolFi V2 pool account. Pools are discovered on-chain from the SolFi V2 program by their 1,728-byte size, so new pools are included automatically.',
  solana: { tvl },
}
