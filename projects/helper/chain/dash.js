const sdk = require('@defillama/sdk')
const { PromisePool } = require('@supercharge/promise-pool')

const { utxo } = sdk.chains
const CHAIN = 'dash'

// DASH balance in whole coins
async function getBalance(addr) {
  const duffs = await utxo.getBalance({ chain: CHAIN, address: addr })
  return utxo.fromBaseUnits(duffs, utxo.CHAINS[CHAIN].decimals)
}

async function sumTokens({ balances = {}, owners = [] }) {
  const { results, errors } = await PromisePool
    .withConcurrency(5)
    .for(owners)
    .process(getBalance)

  if (errors && errors.length) throw errors[0]

  const total = results.reduce((sum, balance) => sum + balance, 0)
  sdk.util.sumSingleBalance(balances, 'dash', total)
  return balances
}

module.exports = {
  sumTokens
}
