const { getConnection, sumTokens2 } = require('../helper/solana')
const { PublicKey } = require('@solana/web3.js')

// Pool account (256 bytes, "LEANAMM1" header): mints at 16/48, vaults at 80/112, virtual reserve B at 240 (non-zero only on launch curves)
const PROGRAM_ID = new PublicKey('AMXwyCL9aEBrbEWdMEi1ro89VCwPhNrQPdeRkGCf9n8E')
const POOL_SIZE = 256
const MAGIC = 'DkvLjahoKdr' // "LEANAMM1" in base58
const LEAN = 'B2HU7PEkoKmhkMhfZa5tFN3YJdwLeLq6Fg85saoo111'

async function getVaults() {
  const accounts = await getConnection().getProgramAccounts(PROGRAM_ID, {
    filters: [{ dataSize: POOL_SIZE }, { memcmp: { offset: 0, bytes: MAGIC } }],
    dataSlice: { offset: 16, length: 232 },
  })
  const key = (data, offset) => new PublicKey(data.subarray(offset - 16, offset + 16)).toBase58()
  return accounts.flatMap(({ account: { data } }) => {
    const vaultB = { mint: key(data, 48), vault: key(data, 112) }
    // a launch curve's A vault holds the unsold launched supply, so only its quote side counts
    if (data.readBigUInt64LE(240 - 16) > 0n) return [vaultB]
    return [{ mint: key(data, 16), vault: key(data, 80) }, vaultB]
  })
}

async function tvl(api) {
  const vaults = await getVaults()
  const tokenAccounts = vaults.filter(({ mint }) => mint !== LEAN).map(({ vault }) => vault)
  return sumTokens2({ api, tokenAccounts })
}

async function staking(api) {
  const vaults = await getVaults()
  const tokenAccounts = vaults.filter(({ mint }) => mint === LEAN).map(({ vault }) => vault)
  return sumTokens2({ api, tokenAccounts })
}

module.exports = {
  timetravel: false,
  methodology: 'TVL is the tokens held in the vaults of every Lean AMM pool, found by listing the program\'s pool accounts. Launch curves count only their quote side, not the launched token. LEAN held in pools is counted under staking.',
  solana: { tvl, staking },
}
