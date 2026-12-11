const ADDRESSES = require('../coreAssets.json')
const sdk = require('@defillama/sdk')
const { get, post } = require('../http')
const chain = 'ergo'

const API_HOST = 'https://api.ergoplatform.com/api/v1'

const nullAddress = ADDRESSES.null

async function queryTree({ address, params = {}}) {
  return get(`${API_HOST}/boxes/unspent/byErgoTree/${address}`, { params })
}

// Confirmed balance of an address, all three sources answer { confirmed: { nanoErgs, tokens: [{ tokenId, amount }] } }.
// api.ergoplatform.com times out (503 after 30s) on addresses with many boxes such as the ErgoDEX pool script,
// so an indexed node is asked first and the explorers are the fallback.
const BALANCE_SOURCES = [
  (address) => post('https://node.sigmaspace.io/blockchain/balance', JSON.stringify(address), { headers: { 'Content-Type': 'application/json' } }),
  (address) => get(`${API_HOST}/addresses/${address}/balance/total`),
  (address) => get(`https://api.ergo.aap.cornell.edu/api/v1/addresses/${address}/balance/total`),
]

async function getConfirmedBalance(address) {
  let lastError
  for (const source of BALANCE_SOURCES) {
    try {
      const { confirmed } = await source(address)
      if (!confirmed || !Array.isArray(confirmed.tokens)) throw new Error('ergo: unexpected balance response')
      return confirmed
    } catch (e) {
      lastError = e
    }
  }
  throw lastError
}

async function getTokens({ address, balances = {}, tokens = [], blacklistedTokens = [] }) {
  const { nanoErgs, tokens: tokenData } = await getConfirmedBalance(address)
  tokenData.push({ tokenId: nullAddress, amount: nanoErgs ?? 0 })
  tokenData.forEach(({ tokenId, amount }) => {
    if (tokens.length && !tokens.includes(tokenId)) return; // sum only whitelistedTokens
    if (blacklistedTokens.includes(tokenId)) return; // skip blacklisted tokens
    sdk.util.sumSingleBalance(balances, tokenId, amount, chain)
  })
}

async function sumTokens({ owners = [], tokens = [], balances = {}, blacklistedTokens = [], tokensAndOwners = [], owner,}) {
  if (owner) owners = [owner]
  if (tokensAndOwners.length) {
    for (const [token, owner] of tokensAndOwners)
      await getTokens({ address: owner, balances, tokens: [token], blacklistedTokens, })
    return balances
  }

  for (const address of owners)
    await getTokens({ address, balances, tokens, blacklistedTokens, })
  return balances
}

function sumTokensExport(args) {
  return () => sumTokens(args)
}

module.exports = {
  sumTokens,
  sumTokensExport,
}