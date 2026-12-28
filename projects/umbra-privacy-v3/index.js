const { sumTokens2 } = require('../helper/solana')
const { sumTokens2: sumEvmTokens, nullAddress } = require('../helper/unwrapLPs')
const { getLogs2 } = require('../helper/cache/getLogs')

const TOKEN_VAULT = '5LEv3ajp7bs8aNfTuNahh9gJtsCGU967VXEQ57dH6w79'
const SOL_VAULT = '88RD7cvkA5bczCKnU9G7JhcAa5tnXBwtSjgLUyNXQDkd'

const UMBRA_MINT = 'PRVT6TB7uss3FrUd2D9xs2zqDBsa3GbMJMwCQsgmeta'

// Elysium: one vault contract holds every asset. HYPE is held natively, since WHYPE deposits
// are unwrapped. Which tokens it accepts is governance state, read from AssetListed since deployment.
const ELYSIUM_VAULT = '0x62C15EeBa2A87E0A84fC73BaF7eaDBFa358DC424'
const ELYSIUM_VAULT_DEPLOY_BLOCK = 31987118

async function tvl(api) {
  return sumTokens2({ api, owner: TOKEN_VAULT, solOwners: [SOL_VAULT], blacklistedTokens: [UMBRA_MINT] })
}

async function staking(api) {
  return sumTokens2({ api, tokensAndOwners: [[UMBRA_MINT, TOKEN_VAULT]] })
}

async function elysiumTvl(api) {
  const logs = await getLogs2({
    api,
    target: ELYSIUM_VAULT,
    eventAbi: 'event AssetListed(address indexed asset, uint8 decimals, bytes32 codehash, uint256 notes)',
    fromBlock: ELYSIUM_VAULT_DEPLOY_BLOCK,
  })
  return sumEvmTokens({ api, owner: ELYSIUM_VAULT, tokens: [nullAddress, ...logs.map(({ asset }) => asset)] })
}

module.exports = {
  start: '2026-12-24',
  timetravel: false,
  methodology:
    'TVL is the sum of the token balances held by the Umbra V3 shielded pools, read directly from chain state. On Solana, V3 custodies every SPL token deposit in token accounts owned by a single vault authority, and native SOL deposits as the lamport balance of a single program-owned vault. On Elysium, a single vault contract holds every listed asset, with HYPE held natively. Nothing is borrowed, lent or rehypothecated by Umbra itself. UMBRA in the pool is not staked: it is an ordinary user deposit like any other token, with no lockup and no rewards. It appears under staking only because DefiLlama reports a protocol\'s own token there.',
  solana: { tvl, staking },
  elysium: { tvl: elysiumTvl, start: '2026-12-26' },
}
