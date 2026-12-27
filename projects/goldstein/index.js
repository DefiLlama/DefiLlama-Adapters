const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokens2 } = require('../helper/unwrapLPs')
const { getLogs2 } = require('../helper/cache/getLogs')
const { ethers } = require('ethers')

const GLDSTN = '0xfCE34D21A92069100E3226638140706cF03a266E'
const USDG = ADDRESSES.robinhood.USDG

// G-Funds: each FundVault is the share token; its assets sit in an ownerless FundBook (vault.book()),
// pending USDG creations sit in the vault's CreationEscrow (vault.escrow()).
// lpRewards = the fund pool's LP rewards contract (Uniswap v4 position NFTs are staked into it).
const FUNDS = [
  { vault: '0x0a4Be7073bc336e451082502D768E8D644CA780c', lpRewards: '0x1b52C934954bc3B4Aa29D07fd422779C47F9fa61', fromBlock: 100084618 }, // gAIX
  { vault: '0x5BE5B092ad0D1f0C81f394F0E00086196115779c', lpRewards: '0xdc7C3a8bd003cE645EEB01b33456fb36B29af20a', fromBlock: 100084639 }, // gHOOD
  { vault: '0x6097C97446606F4D916286F73D381D032cDE7757', lpRewards: '0x6ee47D99Ba3975EF2c4312C838306E771c1a43C5', fromBlock: 113546476 }, // gsHOOD
  { vault: '0x6625D7704133CdF07dB1E01c3B597eBC8348E356', lpRewards: '0xE378C0Bf2560623EeCb5779e0266c29d5E04f395', fromBlock: 130146021 }, // gHOOD3x
  { vault: '0x8c1d676da94B2e46A9320FDbd67b41F9f941b2d5', lpRewards: '0x53f448F3416fd1E062e3Af24fBcCAC3A6BA883F9', fromBlock: 134837016 }, // gAI3x
  { vault: '0x241f864c87236C2AbaF87e9567F1f020362390b7', lpRewards: '0xbCbe200e0d8E58281F563ef6f009CBE45db929A0', fromBlock: 135814745 }, // gsAIX
]
const FUND_SHARES = FUNDS.map(f => f.vault)

const STAKING = '0xd1b722B4A16491c7240e6ad9AB63ae1eA520fb83' // GoldsteinStaking
const BOOSTER = '0x6CDcd4BEeeD9Ef4eD9D961ACb51e5486B1339016' // StakingBooster (also holds the unstreamed reward budget)
const VESTING = [
  '0x3060aDe79732e760eE3C7FbB1342e38387838339', // PulseVestedStake (vesting airdrop allocations)
  '0x6a63bBde70f9BdDD0a5F1ce7baA68da9477de22B', // TeamVestedStake
]

// The protocol-owned GLD/GLDSTN positions are treasury, counted in projects/treasury/goldstein.js
const V4_POSITION_MANAGER = '0x58daec3116aae6D93017bAAea7749052E8a04fA7'

const liveFunds = async (api) => {
  const block = await api.getBlock()
  return FUNDS.filter(f => f.fromBlock < block)
}

// Engines post collateral in a Morpho-style market:
// - the short funds' engines (gsHOOD, gsAIX) post USDG: counted here.
// - the 3x funds' long engines post a wrapper of fund shares (its FUND() is the gHOOD vault for gHOOD3x, the gAIX vault for
//   gAI3x): skipped, because those shares' underlying is already counted in that fund's book. The USDG an engine borrows bought
//   those shares, so it is in that book too.
async function addEngineCollateral(api, engines) {
  const morphos = await api.multiCall({ abi: 'address:MORPHO', calls: engines })
  const markets = await api.multiCall({ abi: 'function marketParams() view returns (address, address, address, address, uint256)', calls: engines })
  const ids = markets.map(m => ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(['address', 'address', 'address', 'address', 'uint256'], [...m])))
  const positions = await api.multiCall({ abi: 'function position(bytes32, address) view returns (uint256 supplyShares, uint128 borrowShares, uint128 collateral)', calls: engines.map((engine, i) => ({ target: morphos[i], params: [ids[i], engine] })) })
  const wrapped = await api.multiCall({ abi: 'address:FUND', calls: markets.map(m => m[1]), permitFailure: true })
  const ours = FUNDS.map(f => f.vault.toLowerCase())
  positions.forEach((p, i) => {
    if (BigInt(p.collateral) === 0n) return
    if (markets[i][1].toLowerCase() === USDG.toLowerCase()) return api.add(USDG, p.collateral)
    if (wrapped[i] && ours.includes(wrapped[i].toLowerCase())) return
    throw new Error(`engine ${engines[i]} collateral ${markets[i][1]} is neither USDG nor one of our fund shares`)
  })
}

async function tvl(api) {
  const vaults = (await liveFunds(api)).map(f => f.vault)
  const books = await api.multiCall({ abi: 'address:book', calls: vaults })
  const escrows = await api.multiCall({ abi: 'address:escrow', calls: vaults })
  const listed = await api.multiCall({ abi: 'address[]:everListedAssets', calls: vaults })

  const calls = listed.flatMap((tokens, i) => tokens.map(token => ({ target: token, params: books[i] })))
  const tokens = calls.map(c => c.target)
  // probe: only the fund engines are ERC-4626, plain tokens revert on asset()
  const underlyings = await api.multiCall({ abi: 'address:asset', calls: tokens, permitFailure: true })
  const engines = [...new Set(tokens.filter((_, i) => underlyings[i]))]
  await addEngineCollateral(api, engines)

  // idle USDG: pending creations (escrow), the vault itself and the engines
  await api.sumTokens({ owners: [...escrows, ...vaults, ...engines], tokens: [USDG] })
  const plain = calls.filter((_, i) => !underlyings[i])
  const bals = await api.multiCall({ abi: 'erc20:balanceOf', calls: plain })
  api.add(plain.map(c => c.target), bals)
}

async function staking(api) {
  await api.sumTokens({ owner: STAKING, tokens: [GLDSTN] })
  // Booster: staked + cooling down + rewards already owed to stakers; the unstreamed reward budget is left out
  for (const abi of ['uint256:totalBooster', 'uint256:totalUnstaking', 'uint256:totalPending'])
    api.add(GLDSTN, await api.call({ abi, target: BOOSTER }))
}

async function vesting(api) {
  return api.sumTokens({ owners: VESTING, tokens: [GLDSTN] })
}

// keep only the unique staked position ids, not every Staked log
const stakedIds = ({ cache, logs }) => {
  cache.logs = [...new Set([...(cache.logs ?? []), ...logs.map(l => l.tokenId.toString())])]
}

async function pool2(api) {
  // fund pools: positions staked in each fund's LP rewards contract
  const candidates = []
  for (const { lpRewards, fromBlock } of await liveFunds(api)) {
    const ids = await getLogs2({ api, target: lpRewards, fromBlock, eventAbi: 'event Staked(uint256 indexed tokenId, address indexed owner, uint128 liquidity, uint256 weight)', extraKey: 'staked-ids', customCacheFunction: stakedIds })
    ids.forEach(id => candidates.push({ id, holder: lpRewards }))
  }

  // burned positions revert on ownerOf
  const owners = await api.multiCall({ abi: 'function ownerOf(uint256) view returns (address)', target: V4_POSITION_MANAGER, calls: candidates.map(c => c.id), permitFailure: true })
  const positionIds = candidates.filter((c, i) => owners[i] && owners[i].toLowerCase() === c.holder.toLowerCase()).map(c => c.id)
  if (!positionIds.length) return {}

  // fund shares are left out: their underlying is already in tvl. Only the USDG side of fund pools is counted.
  return sumTokens2({ api, resolveUniV4: true, uniV4ExtraConfig: { positionIds }, blacklistedTokens: FUND_SHARES })
}

module.exports = {
  methodology: 'TVL is the underlying assets of the G-Funds: every token held in each fund\'s book plus idle USDG awaiting creation. For the short funds (gsHOOD, gsAIX), the USDG their engines hold and post as collateral in their Morpho-style lending markets is counted. The leveraged funds\' engines (gHOOD3x, gAI3x) post gHOOD and gAIX fund shares as collateral and borrow USDG to buy them; those shares are not counted again, because their underlying is already in gHOOD\'s and gAIX\'s books. Fund share tokens are not counted. Staking is GLDSTN in the staking contract and the GLDSTN staked, unstaking or owed as rewards in the Booster. Vesting is GLDSTN in the vested-stake contracts. Pool2 is the Uniswap v4 positions staked in the fund pools\' LP rewards contracts (USDG side only, the fund-share side is already in TVL). The protocol-owned GLD/GLDSTN positions are treasury and are counted in the treasury adapter, not here.',
  robinhood: { tvl, staking, vesting, pool2 },
}
