const { get } = require('../helper/http')

module.exports = {
  misrepresentedTokens: true,
  // the canister answers "canister_error: failed to process your request" to every call, on ic0.app and on raw.icp0.io, for the whole 21 days of error logs
  deadFrom: '2026-11-07',
  icp: { tvl },
}

async function tvl(api) {
  let response = await get('https://ic0.app/api/v2/canister/5ez4n-ayaaa-aaaah-qdqua-cai/query/getTvl')
  const satoshiAmount = parseInt(response.replace(/"/g, ''))
  const btcAmount = satoshiAmount / 100000000
  api.add('bitcoin', btcAmount)
}
