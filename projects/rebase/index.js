const { getMultipleAccounts } = require('../helper/solana')
const ADDRESSES = require('../helper/coreAssets.json')

const router = '3KJ6NJxvb9oWT5xQ4XnNhnYfXVZ6QiMqztf1KV3nxfZN'
const farm = 'AaDNYuBBrDnRHTnDhAWPodyp6dhyhehYeHNzAAQit9GR'

async function tvl(api) {
  const [account] = await getMultipleAccounts([farm], { api })
  if (!account || account.owner.toBase58() !== router || account.executable ||
      account.data.length !== 73 || account.data[0] !== 2)
    throw new Error('Invalid reBase farm account')

  // The v2 ledger starts with a version byte and total deposited lamports.
  // Individual position balances include rent and may have unsolicited transfers.
  api.add(ADDRESSES.solana.SOL, account.data.readBigUInt64LE(1).toString())
}

module.exports = {
  timetravel: false,
  start: '2026-12-22',
  methodology: 'Counts the SOL principal deposited by users in the reBase farm. Excludes rent, unsolicited transfers, reBase rewards, treasury balances and Meteora liquidity.',
  solana: { tvl },
}
