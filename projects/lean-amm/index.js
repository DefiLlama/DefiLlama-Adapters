const { getConnection, sumTokens2 } = require('../helper/solana')
const { PublicKey } = require('@solana/web3.js')

// Lean AMM: a constant-product AMM written in Lean 4 (https://github.com/MidTermDev/lean-amm).
// Each pool is a 256-byte account starting with "LEANAMM1"; its two vaults are at offsets 80 and 112.
const PROGRAM_ID = new PublicKey('AMXwyCL9aEBrbEWdMEi1ro89VCwPhNrQPdeRkGCf9n8E')
const POOL_SIZE = 256
const MAGIC = 'DkvLjahoKdr' // "LEANAMM1" in base58

async function tvl(api) {
  const accounts = await getConnection().getProgramAccounts(PROGRAM_ID, {
    filters: [{ dataSize: POOL_SIZE }, { memcmp: { offset: 0, bytes: MAGIC } }],
    dataSlice: { offset: 80, length: 64 },
  })
  const tokenAccounts = accounts.flatMap(({ account: { data } }) => [
    new PublicKey(data.subarray(0, 32)).toBase58(),
    new PublicKey(data.subarray(32, 64)).toBase58(),
  ])
  return sumTokens2({ api, tokenAccounts })
}

module.exports = {
  timetravel: false,
  methodology: 'TVL is the tokens held in the vaults of every Lean AMM pool, found by listing the program\'s pool accounts.',
  solana: { tvl },
}
