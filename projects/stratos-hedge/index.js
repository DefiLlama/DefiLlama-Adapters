const { get } = require('../helper/http')

// Stratos's per-coin pools (and its market-making vault) hedge on Lighter's Robinhood Chain deployment, whose
// collateral is USDG in the ZkLighter contract 0x94bAB9693Ba2f6358507eFfcbd372b0660AFfF9d. These are their Lighter
// accounts, by account index. Their collateral is also part of Lighter's own deposits.
const LIGHTER_ACCOUNTS = [
  58200, // ETH pool (pid 0), owned by its flint account 0x45B2c40895fb115Db7a269F2025BF505BFe4d878
  58201, // HYPE pool (pid 1), owned by its flint account 0x12B9C77D061275e6aeDE852f593C97c6D5A9a8af
  56474, // market-making vault 0xb4759fd60df5d49f04a64a580129d7e0d17a5009, through its hedge wallet
]

async function tvl(api) {
  const timestamp = Math.floor(api.timestamp / 86400) * 86400
  for (const index of LIGHTER_ACCOUNTS) {
    const { code, resolution, pnl } = await get('https://api.rh.lighter.xyz/api/v2/pnl', {
      params: { by: 'index', value: String(index), resolution: '1d', start_timestamp: timestamp - 86400, end_timestamp: timestamp },
    })
    const snapshot = Array.isArray(pnl) && pnl.find(point => point.timestamp === timestamp && point.is_final === true)
    if (code !== 200 || resolution !== '1d' || !snapshot || !Number.isFinite(snapshot.total_equity) || snapshot.total_equity < 0)
      throw new Error(`Missing or invalid Lighter daily equity for account ${index} at ${timestamp}`)
    api.addUSDValue(snapshot.total_equity)
  }
}

module.exports = {
  misrepresentedTokens: true,
  doublecounted: true,
  start: '2026-12-25',
  methodology:
    'Equity of the Lighter accounts where the Stratos pools and market-making vault hold their hedges, from Lighter\'s official Robinhood Chain API at the latest completed UTC day. ' +
    'The collateral is USDG held by Lighter\'s contract on Robinhood Chain and is also counted as Lighter deposits, so this listing is marked double counted.',
  robinhood: { tvl },
}
