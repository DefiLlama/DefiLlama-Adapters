const { getConnection, sumTokens2 } = require('../helper/solana')
const { PublicKey } = require('@solana/web3.js')

// Gabox (https://gabox.fun): gacha machines on Solana. Each machine keeps a
// prize reserve of its coin in a vault token account. TVL is the sum of every
// machine's vault.
// Two machine account types, both with `vault` at byte offset 72
// (8-byte discriminator, then creator and mint as 32-byte addresses):
//   Pool         discriminator [160,225,233,104,174,129,200,79]
//   TokenMachine discriminator [172,78,148,21,221,58,3,215]
const GABOX_PROGRAM = new PublicKey('GaBoxR9nYcK1zeu8EvSJVHV3SrYpCFmvbh2MLgobMcUA')
const DISCRIMINATORS = ['TumAaNSqra2', 'VpbQcn3t3ci'] // base58 of the two discriminators above
const VAULT_OFFSET = 72

async function tvl(api) {
  const connection = getConnection()
  const vaults = []
  for (const bytes of DISCRIMINATORS) {
    const accounts = await connection.getProgramAccounts(GABOX_PROGRAM, {
      filters: [{ memcmp: { offset: 0, bytes } }],
      dataSlice: { offset: VAULT_OFFSET, length: 32 },
    })
    for (const { account } of accounts) vaults.push(new PublicKey(account.data).toBase58())
  }
  return sumTokens2({ api, tokenAccounts: vaults })
}

module.exports = {
  timetravel: false,
  methodology: 'TVL is the coin reserves held in the vault of every Gabox machine (Pool and TokenMachine accounts of the Gabox program).',
  solana: { tvl },
}
