const { sumTokens2 } = require('../helper/solana')

// Owns one token account per mint, across SPL Token and Token-2022
const TOKEN_VAULT = '5LEv3ajp7bs8aNfTuNahh9gJtsCGU967VXEQ57dH6w79'
// SOL is not wrapped: it is held as lamports in this program-owned account
const SOL_VAULT = '88RD7cvkA5bczCKnU9G7JhcAa5tnXBwtSjgLUyNXQDkd'

const UMBRA_MINT = 'PRVT6TB7uss3FrUd2D9xs2zqDBsa3GbMJMwCQsgmeta'

async function tvl(api) {
  return sumTokens2({ api, owner: TOKEN_VAULT, solOwners: [SOL_VAULT], blacklistedTokens: [UMBRA_MINT] })
}

async function staking(api) {
  return sumTokens2({ api, tokensAndOwners: [[UMBRA_MINT, TOKEN_VAULT]] })
}

module.exports = {
  timetravel: false,
  start: '2026-12-24',
  methodology:
    'TVL is the sum of the token balances held by the Umbra V3 shielded pool on Solana, read directly from chain state. V3 custodies every SPL token deposit in token accounts owned by a single vault authority, and native SOL deposits as the lamport balance of a single program-owned vault. Nothing is borrowed, lent or rehypothecated by Umbra itself. UMBRA in the pool is not staked: it is an ordinary user deposit like any other token, with no lockup and no rewards. It appears under staking only because DefiLlama reports a protocol\'s own token there.',
  solana: { tvl, staking },
}
