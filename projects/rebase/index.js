const { svm } = require('@defillama/sdk').chains
const { getConnection } = require('../helper/solana')
const ADDRESSES = require('../helper/coreAssets.json')

const router = '3KJ6NJxvb9oWT5xQ4XnNhnYfXVZ6QiMqztf1KV3nxfZN'
const POSITION_SIZE = 49

async function tvl(api) {
  const accounts = await svm.getProgramAccounts({
    chain: api.chain,
    programId: router,
    filters: [{ dataSize: POSITION_SIZE }],
    dataSlice: { offset: 0, length: 0 },
  })
  const rent = await getConnection().getMinimumBalanceForRentExemption(POSITION_SIZE)
  for (const { account } of accounts) {
    const balance = account.lamports - rent
    if (balance > 0) api.add(ADDRESSES.solana.SOL, balance)
  }
}

module.exports = {
  timetravel: false,
  start: '2026-12-22',
  methodology: 'Counts the native SOL balances held by user position accounts in the reBase farm, excluding rent, reBase rewards, treasury balances and Meteora liquidity.',
  solana: { tvl },
}
