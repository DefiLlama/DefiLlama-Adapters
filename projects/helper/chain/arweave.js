const sdk = require('@defillama/sdk')
const { get } = require('../http')
const { PromisePool } = require('@supercharge/promise-pool')

const url = addr => 'https://arweave.net/wallet/' + addr + '/balance'

async function getBalance(addr) {
  const balance = await get(url(addr))
  return +balance / 1e12 // winston -> AR
}

async function sumTokens({ balances = {}, owners = [] }) {
  const { results, errors } = await PromisePool
    .withConcurrency(5)
    .for(owners)
    .process(getBalance)

  if (errors && errors.length) throw errors[0]

  const total = results.reduce((sum, balance) => sum + balance, 0)
  sdk.util.sumSingleBalance(balances, 'coingecko:arweave', total)
  return balances
}

module.exports = {
  sumTokens
}
