const { createHash } = require('crypto')
const { PublicKey } = require('@solana/web3.js')
const bs58 = require('bs58').default
const { getConnection } = require('../helper/solana')
const { get } = require('../helper/http')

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
  const [vaults, positions] = await Promise.all([
    accounts(connection, 'Vault', 8, 96),
    accounts(connection, 'StrategyPosition', 72, 40),
  ])
  const vaultById = new Map(vaults.map(({ account: { data } }) =>
    [addressAt(data, 0), { token: addressAt(data, 32), lp: addressAt(data, 64) }]))
  const shares = new Map()
  for (const { account: { data } } of positions) {
    // lp_amount still includes escrowed shares until the withdrawal settles.
    const amount = data.readBigUInt64LE(32)
    if (!amount) continue
    const id = addressAt(data, 0)
    shares.set(id, (shares.get(id) || 0n) + amount)
  }

  const mints = [...new Set([...shares.keys()].flatMap(id => {
    const { token, lp } = vaultById.get(id)
    return [token, lp]
  }))]
  const decimals = new Map()
  for (let i = 0; i < mints.length; i += 100) {
    const batch = mints.slice(i, i + 100)
    const infos = await connection.getMultipleAccountsInfo(batch.map(m => new PublicKey(m)), 'finalized')
    batch.forEach((mint, j) => decimals.set(mint, infos[j].data.readUInt8(44)))
  }

  await Promise.all([...shares].map(async ([id, amount]) => {
    const { token, lp } = vaultById.get(id)
    const { items } = await get(`https://api.backyard.finance/v2/vaults/${id}/history?window=1d`)
    const latest = items.at(-1)
    if (!latest?.sharePrice.available || Date.now() - Date.parse(latest.at) > 4 * 3600000)
      throw new Error(`Missing current share price for vault ${id}`)
    const [whole, fraction = ''] = latest.sharePrice.value.split('.')
    const value = amount * BigInt(whole + fraction) * 10n ** BigInt(decimals.get(token))
    api.add(token, (value / 10n ** BigInt(decimals.get(lp) + fraction.length)).toString())
  }))
}

module.exports = {
  timetravel: false,
  methodology: 'Values shares recorded by production Backyard strategy positions, including pending withdrawals, at the underlying-token exchange rate from each vault’s latest hourly observation.',
  solana: { tvl },
}
