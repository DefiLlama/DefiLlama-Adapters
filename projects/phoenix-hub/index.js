const { callSoroban } = require('../helper/chain/stellar')

// Phoenix DeFi Hub AMM factory on Stellar/Soroban.
// query_all_pools_details returns every factory pool with live token reserves:
// https://github.com/Phoenix-Protocol-Group/phoenix-contracts
const FACTORY = 'CB4SVAWJA6TSRNOJZ7W2AWFW46D5VR4ZMFZKDIKXEINZCZEGZCJZCKMI'

async function tvl(api) {
  const pools = await callSoroban(FACTORY, 'query_all_pools_details')
  for (const pool of pools) {
    const { asset_a, asset_b } = pool.pool_response
    api.add(asset_a.address, asset_a.amount.toString())
    api.add(asset_b.address, asset_b.amount.toString())
  }
}

module.exports = {
  // Soroban reads go through simulateTransaction, which only sees the current ledger.
  timetravel: false,
  methodology:
    'Counts liquidity locked in all Phoenix DeFi Hub AMM pools. Pools are enumerated from the factory contract and each pool\'s token reserves are read on-chain.',
  stellar: { tvl },
}
