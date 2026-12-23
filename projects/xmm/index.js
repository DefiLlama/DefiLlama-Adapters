const { PublicKey } = require('@solana/web3.js')
const { getConfig } = require('../helper/cache')
const { getMultipleAccounts, sumTokens2 } = require('../helper/solana')

const PROGRAM = 'xmm9LkUX7yWLoMNEpeGwxtVF8BZjJsNUih5bqx1in1Z'
const POOLS_API = 'https://xmm.carbium.sh/api/v1/pools'

// Every xMM account starts with a 1-byte discriminator, and each pool kind stores its two token vaults back to back.
// Keyed by account size: Apex (concentrated liquidity) pools are 1545 bytes, Pulse (oracle-priced) pools 808 bytes.
const POOL_KINDS = {
  1545: { disc: 2, vault0: 130 },
  808: { disc: 7, vault0: 136 },
}

async function tvl(api) {
  // The API only lists pool addresses; each pool account is read on chain and its vaults are taken from its own bytes.
  const { pools } = await getConfig('xmm', POOLS_API)
  const infos = await getMultipleAccounts(pools.map((p) => p.addresses.pool), { api })
  const tokenAccounts = []
  infos.forEach((info) => {
    const kind = info && POOL_KINDS[info.data.length]
    if (!kind || info.owner.toBase58() !== PROGRAM || info.data[0] !== kind.disc) return // closed, or not an xMM pool
    for (const o of [kind.vault0, kind.vault0 + 32]) tokenAccounts.push(new PublicKey(info.data.subarray(o, o + 32)).toBase58())
  })
  // an empty or unreadable list is a failed read, never a TVL of 0
  if (!tokenAccounts.length) throw new Error('xmm: no xMM pool read from the pool list')
  return sumTokens2({ api, tokenAccounts })
}

module.exports = {
  timetravel: false,
  methodology: 'TVL is the value of the two token vaults of every listed xMM pool, Apex and Pulse. Pool addresses come from the xMM pool list; each pool account is read on chain, checked to belong to the xMM program, and its two vault addresses are taken from the account data. The vault balances are read on chain.',
  solana: { tvl },
}
