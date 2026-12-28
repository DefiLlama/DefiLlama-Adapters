const { get } = require('../http')

// HNS balance in dollarydoos (6 decimals): sum of the address's unspent coins from an hsd node.
// Only plain coins (covenant NONE) are counted, as the Rosen app does.
async function getBalance(addr) {
  const coins = await get(`https://hsd.ergexplorer.com/coin/address/${addr}`)
  return coins
    .filter(coin => !coin.covenant || coin.covenant.action === 'NONE')
    .reduce((sum, coin) => sum + Number(coin.value), 0)
}

async function sumTokens({ api, owners = [] }) {
  for (const owner of owners) {
    const balance = await getBalance(owner)
    api.addCGToken('handshake', balance / 1e6)
  }
  return api.getBalances()
}

module.exports = {
  getBalance,
  sumTokens,
}
