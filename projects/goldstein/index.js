const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokens2 } = require('../helper/unwrapLPs')
const { getLogs2 } = require('../helper/cache/getLogs')

const GLDSTN = '0xfCE34D21A92069100E3226638140706cF03a266E'

// G-Funds: each FundVault is the share token; its assets sit in an ownerless FundBook (vault.book()),
// pending USDG creations sit in the vault's CreationEscrow (vault.escrow()).
// lpRewards = the fund pool's LP rewards contract (Uniswap v4 position NFTs are staked into it).
const FUNDS = [
  { vault: '0x0a4Be7073bc336e451082502D768E8D644CA780c', lpRewards: '0x1b52C934954bc3B4Aa29D07fd422779C47F9fa61', fromBlock: 100084618 }, // gAIX
  { vault: '0x5BE5B092ad0D1f0C81f394F0E00086196115779c', lpRewards: '0xdc7C3a8bd003cE645EEB01b33456fb36B29af20a', fromBlock: 100084639 }, // gHOOD
  { vault: '0x6097C97446606F4D916286F73D381D032cDE7757', lpRewards: '0x6ee47D99Ba3975EF2c4312C838306E771c1a43C5', fromBlock: 113546476 }, // gsHOOD
]
const FUND_SHARES = FUNDS.map(f => f.vault)

const STAKING = '0xd1b722B4A16491c7240e6ad9AB63ae1eA520fb83' // GoldsteinStaking
const BOOSTER = '0x6CDcd4BEeeD9Ef4eD9D961ACb51e5486B1339016' // StakingBooster (also holds the unstreamed reward budget)
const VESTING = [
  '0x3060ADe79732E760ee3C7fbb1342e38387838339', // PulseVestedStake (vesting airdrop allocations)
  '0x6a63bBde70f9BdDD0a5F1ce7baA68da9477de22B', // TeamVestedStake
]

// The protocol-owned GLD/GLDSTN positions are treasury, counted in projects/treasury/goldstein.js
const V4_POSITION_MANAGER = '0x58daec3116aae6D93017bAAea7749052E8a04fA7'

async function tvl(api) {
  // permitFailure + filter: a fund that is not deployed yet at a historical block is skipped
  const allBooks = await api.multiCall({ abi: 'address:book', calls: FUND_SHARES, permitFailure: true })
  const vaults = FUND_SHARES.filter((_, i) => allBooks[i])
  const books = allBooks.filter(Boolean)
  const escrows = await api.multiCall({ abi: 'address:escrow', calls: vaults })
  const listed = await api.multiCall({ abi: 'address[]:everListedAssets', calls: vaults })

  // idle USDG: pending creations (escrow) and anything on the vault itself
  await api.sumTokens({ owners: [...escrows, ...vaults], tokens: [ADDRESSES.robinhood.USDG] })

  const calls = listed.flatMap((tokens, i) => tokens.map(token => ({ target: token, params: books[i] })))
  const tokens = calls.map(c => c.target)
  const bals = await api.multiCall({ abi: 'erc20:balanceOf', calls })
  // a holding that is itself an ERC-4626 share (gsHOOD's leveraged engine) is counted at its net assets
  // (collateral minus debt, as the engine's convertToAssets reports), never at the gross position
  const underlyings = await api.multiCall({ abi: 'address:asset', calls: tokens, permitFailure: true })
  const wrapped = calls.map((_, i) => i).filter(i => underlyings[i] && +bals[i] > 0)
  const netAssets = await api.multiCall({ abi: 'function convertToAssets(uint256) view returns (uint256)', calls: wrapped.map(i => ({ target: tokens[i], params: bals[i] })) })
  wrapped.forEach((i, j) => { bals[i] = 0; api.add(underlyings[i], netAssets[j]) })
  api.add(tokens, bals)
}

async function staking(api) {
  await api.sumTokens({ owner: STAKING, tokens: [GLDSTN] })
  // Booster: staked + cooling down + rewards already owed to stakers; the unstreamed reward budget is left out
  const parts = await api.multiCall({ abi: 'uint256:totalBooster', calls: [BOOSTER], permitFailure: true })
  parts.push(...await api.multiCall({ abi: 'uint256:totalUnstaking', calls: [BOOSTER], permitFailure: true }))
  parts.push(...await api.multiCall({ abi: 'uint256:totalPending', calls: [BOOSTER], permitFailure: true }))
  parts.forEach(v => api.add(GLDSTN, v ?? 0))
}

async function vesting(api) {
  return api.sumTokens({ owners: VESTING, tokens: [GLDSTN] })
}

async function pool2(api) {
  // fund pools: positions staked in each fund's LP rewards contract
  const candidates = []
  const block = await api.getBlock()
  for (const { lpRewards, fromBlock } of FUNDS) {
    if (fromBlock >= block) continue
    const logs = await getLogs2({ api, target: lpRewards, fromBlock, eventAbi: 'event Staked(uint256 indexed tokenId, address indexed owner, uint128 liquidity, uint256 weight)' })
    const ids = [...new Set(logs.map(l => l.tokenId.toString()))]
    ids.forEach(id => candidates.push({ id, holder: lpRewards }))
  }

  const owners = await api.multiCall({ abi: 'function ownerOf(uint256) view returns (address)', target: V4_POSITION_MANAGER, calls: candidates.map(c => c.id), permitFailure: true })
  const positionIds = candidates.filter((c, i) => owners[i] && owners[i].toLowerCase() === c.holder.toLowerCase()).map(c => c.id)
  if (!positionIds.length) return {}

  // fund shares are left out: their underlying is already in tvl. Only the USDG side of fund pools is counted.
  return sumTokens2({ api, resolveUniV4: true, uniV4ExtraConfig: { positionIds }, blacklistedTokens: FUND_SHARES })
}

module.exports = {
  methodology: 'TVL is the underlying assets of the G-Funds: every token held in each fund\'s book (leveraged-engine shares counted at their net assets) plus idle USDG awaiting creation. Fund share tokens are not counted. Staking is GLDSTN in the staking contract and the Booster; vesting is GLDSTN in the vested-stake contracts. Pool2 is the Uniswap v4 positions staked in the fund pools\' LP rewards contracts (USDG side only; the fund-share side is already in TVL). The protocol-owned GLD/GLDSTN positions are treasury and are counted in the treasury adapter, not here.',
  robinhood: { tvl, staking, vesting, pool2 },
}
