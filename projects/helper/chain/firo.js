const { get } = require('../http')

// FIRO balance in satoshis (8 decimals), read from the official explorer's insight API
async function getBalance(addr) {
  return Number(await get(`https://explorer.firo.org/insight-api-zcoin/addr/${addr}/balance`))
}

async function sumTokens({ api, owners = [] }) {
  for (const owner of owners) {
    const balance = await getBalance(owner)
    api.addCGToken('zcoin', balance / 1e8)
  }
  return api.getBalances()
}

module.exports = {
  getBalance,
  sumTokens,
}
