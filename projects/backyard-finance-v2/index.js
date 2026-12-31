const { createHash } = require('crypto')
const { PublicKey } = require('@solana/web3.js')
const bs58 = require('bs58').default
const { getConnection } = require('../helper/solana')

const program = new PublicKey('BAcKyARDrwWcBQ9nrvfkk8PjKvhfdTf3eQCjgg3SB7UW')
const addressAt = (data, offset) => new PublicKey(data.subarray(offset, offset + 32)).toBase58()

function accounts(connection, type, offset, length) {
  const discriminator = createHash('sha256').update('account:' + type).digest().subarray(0, 8)
  return connection.getProgramAccounts(program, {
    commitment: 'finalized',
    filters: [{ memcmp: { offset: 0, bytes: bs58.encode(discriminator) } }],
    dataSlice: { offset, length },
  })
}

async function tvl(api) {
  const connection = getConnection()
  const vaults = await accounts(connection, 'Vault', 8, 96)
  const positions = await accounts(connection, 'StrategyPosition', 72, 40)
  const lpByVault = new Map(vaults.map(({ account: { data } }) =>
    [addressAt(data, 0), addressAt(data, 64)]))
  const shares = new Map()
  for (const { account: { data } } of positions) {
    // lp_amount still includes escrowed shares until the withdrawal settles.
    const amount = data.readBigUInt64LE(32)
    if (!amount) continue
    const id = addressAt(data, 0)
    shares.set(id, (shares.get(id) || 0n) + amount)
  }

  for (const [id, amount] of shares) {
    const mint = lpByVault.get(id)
    if (!mint) throw new Error(`Missing Backyard vault ${id}`)
    api.add(mint, amount.toString())
  }
}

module.exports = {
  doublecounted: true,
  timetravel: false,
  methodology: 'Sums the on-chain LP shares recorded by production Backyard strategy positions by LP mint, including shares pending withdrawal until settlement.',
  solana: { tvl },
}
