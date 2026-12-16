const { fetchLocal, mkMeta } = require('../helper/pact')

// Kadena Quantum Vault: KDA held in vault accounts of the free.quantum-vault-v2 contract.
// The contract is deployed (locked, same module hash) on all 20 Kadena chains; every vault keeps its KDA in its own c: account.
const API = 'https://api.chainweb-community.org/chainweb/0.0/mainnet01'
const MODULE = 'free.quantum-vault-v2'
const CHAIN_COUNT = 20
const GAS_PRICE = 0.00000001

const toNumber = (value) => {
  const parsed = Number(value !== null && typeof value === 'object' ? (value.decimal ?? value.int) : value)
  if (!Number.isFinite(parsed) || parsed < 0) throw new Error(`kadena-quantum-vault: bad balance ${JSON.stringify(value)}`)
  return parsed
}

// A vault is registered by create-vault before deposit creates its coin account,
// so a registered but unfunded vault has no coin row yet: count it as zero.
async function chainTotal(chainId) {
  const data = await fetchLocal({
    pactCode: `(fold (+) 0.0 (map (lambda (id) (let ((account (at "account" (${MODULE}.get-vault id)))) (try 0.0 (coin.get-balance account)))) (keys ${MODULE}.vaults)))`,
    meta: mkMeta('', String(chainId), GAS_PRICE, 150000, Math.round(Date.now() / 1000) - 10, 600),
  }, `${API}/chain/${chainId}/pact`)
  if (data?.result?.status !== 'success')
    throw new Error(`kadena-quantum-vault: failed on chain ${chainId}: ${JSON.stringify(data?.result?.error ?? data).slice(0, 200)}`)
  return toNumber(data.result.data)
}

async function tvl(api) {
  let total = 0
  for (let chainId = 0; chainId < CHAIN_COUNT; chainId++) total += await chainTotal(chainId)
  api.addCGToken('kadena', total)
}

module.exports = {
  timetravel: false,
  methodology: 'Sum of the KDA balances of every vault account created in the free.quantum-vault-v2 contract, across all 20 Kadena chains.',
  kadena: { tvl },
}
