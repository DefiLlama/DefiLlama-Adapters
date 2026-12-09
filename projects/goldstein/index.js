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
]

// gUSDG: the USDG savings vault (ERC-4626). It keeps idle USDG and lends the rest through its places
// (placesList()); a lending place supplies USDG to a Morpho-style market (MORPHO(), MARKET_ID()).
const GUSDG = { vault: '0xAbBFf2B5c3Cb95Ab725feaeaA37e8b68A6d67534', fromBlock: 130077540 }

const FUND_SHARES = [...FUNDS.map(f => f.vault), GUSDG.vault]
const MARKET_ABI = 'function market(bytes32) view returns (uint128 totalSupplyAssets, uint128 totalSupplyShares, uint128 totalBorrowAssets, uint128 totalBorrowShares, uint128 lastUpdate, uint128 fee)'

// ShekelSeat: a wallet must hold a seat to stake. Its rankStakeSources() are the contracts a seat's stake is read from
// (the staking contract, the Booster and the vested-stake contracts); effectiveStakeOf(seat) sums stakedOf(owner) over them.
const SEAT = '0x112495A94b0ab18da95263b77513a7D40D65380A'
// GLDSTN (0xfCE3…266E) has no address price on coins.llama.fi yet; it is priced through its CoinGecko id
const GLDSTN_CG = 'goldstein'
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
// - gsHOOD's short engines post USDG: counted here.
// - gHOOD3x's long engine posts a wrapper of gHOOD fund shares (its FUND() is the gHOOD vault): skipped, because those shares'
//   underlying is already counted in gHOOD's book. The USDG it borrows bought those gHOOD shares, so it is in gHOOD's book too.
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

// gUSDG's lending markets, once each, with the place's loan token checked to be USDG
async function gusdgMarkets(api) {
  const places = await api.call({ abi: 'address[]:placesList', target: GUSDG.vault })
  const ids = await api.multiCall({ abi: 'bytes32:MARKET_ID', calls: places, permitFailure: true })
  const cores = await api.multiCall({ abi: 'address:MORPHO', calls: places, permitFailure: true })
  const assets = await api.multiCall({ abi: 'address:ASSET', calls: places, permitFailure: true })
  const seen = new Set()
  const out = []
  places.forEach((_, i) => {
    if (!ids[i] || !cores[i]) return // not a lending place
    if (!assets[i] || assets[i].toLowerCase() !== USDG.toLowerCase()) throw new Error(`gUSDG place ${places[i]} does not lend USDG`)
    const key = `${cores[i].toLowerCase()}-${ids[i]}`
    if (seen.has(key)) return
    seen.add(key)
    out.push({ core: cores[i], id: ids[i] })
  })
  const totals = await api.multiCall({ abi: MARKET_ABI, calls: out.map(m => ({ target: m.core, params: [m.id] })) })
  return { places, totals }
}

// gUSDG: its idle USDG (on the vault and any place), plus each lending market's cash (supplied minus borrowed).
// That cash covers gUSDG's own supply and anyone else lending USDG into the same market. The borrowed part is left out:
// gHOOD3x's engine borrowed it and minted gHOOD shares with it, so it is already in gHOOD's book.
async function addGusdg(api) {
  if (GUSDG.fromBlock >= await api.getBlock()) return
  const { places, totals } = await gusdgMarkets(api)
  await api.sumTokens({ owners: [GUSDG.vault, ...places], tokens: [USDG] })
  totals.forEach(m => {
    const cash = BigInt(m.totalSupplyAssets) - BigInt(m.totalBorrowAssets)
    if (cash > 0n) api.add(USDG, cash.toString())
  })
}

async function tvl(api) {
  const vaults = (await liveFunds(api)).map(f => f.vault)
  const books = await api.multiCall({ abi: 'address:book', calls: vaults })
  const escrows = await api.multiCall({ abi: 'address:escrow', calls: vaults })
  const listed = await api.multiCall({ abi: 'address[]:everListedAssets', calls: vaults })

  const calls = listed.flatMap((tokens, i) => tokens.map(token => ({ target: token, params: books[i] })))
  const tokens = calls.map(c => c.target)
  // probe: only the gsHOOD short engines are ERC-4626, plain tokens revert on asset()
  const underlyings = await api.multiCall({ abi: 'address:asset', calls: tokens, permitFailure: true })
  const engines = [...new Set(tokens.filter((_, i) => underlyings[i]))]
  await addEngineCollateral(api, engines)

  // idle USDG: pending creations (escrow), the vault itself and the engines
  await api.sumTokens({ owners: [...escrows, ...vaults, ...engines], tokens: [USDG] })
  const plain = calls.filter((_, i) => !underlyings[i])
  const bals = await api.multiCall({ abi: 'erc20:balanceOf', calls: plain })
  api.add(plain.map(c => c.target), bals)

  await addGusdg(api)
}

const toGldstn = (wei) => Number(wei / 10n ** 12n) / 1e6 // 18 decimals, kept to 6

// Every seat holder's stake, once per wallet (one active seat per owner), per live rank-stake source.
// Retired or historical sources count zero, as in effectiveStakeOf.
async function seatStakeBySource(api) {
  const ids = await api.fetchList({ lengthAbi: 'totalSupply', itemAbi: 'function tokenByIndex(uint256) view returns (uint256)', target: SEAT })
  const owners = [...new Set((await api.multiCall({ abi: 'function ownerOf(uint256) view returns (address)', target: SEAT, calls: ids })).map(o => o.toLowerCase()))]
  const sources = await api.call({ abi: 'address[]:rankStakeSources', target: SEAT })
  const retired = await api.multiCall({ abi: 'function retired(address) view returns (bool)', target: SEAT, calls: sources })
  const historical = await api.multiCall({ abi: 'bool:isHistorical', calls: sources })
  const bySource = {}
  for (const [i, source] of sources.entries()) {
    if (retired[i] || historical[i]) continue
    const staked = await api.multiCall({ abi: 'function stakedOf(address) view returns (uint256)', target: source, calls: owners })
    bySource[source.toLowerCase()] = staked.reduce((sum, v) => sum + BigInt(v), 0n)
  }
  return bySource
}

// Staking = the seat holders' stake across every rank-stake source (Goldstein's Board "GLDSTN staked").
// Unstake cooldowns and rewards not yet claimed are not stake, so they are not counted.
async function staking(api) {
  const bySource = await seatStakeBySource(api)
  api.addCGToken(GLDSTN_CG, toGldstn(Object.values(bySource).reduce((a, b) => a + b, 0n)))
}

// Vesting = GLDSTN in the vested-stake contracts that is not already in staking
// (a seat holder's vested stake counts toward their rank, so it is in staking).
async function vesting(api) {
  const bySource = await seatStakeBySource(api)
  const balances = await api.multiCall({ abi: 'erc20:balanceOf', target: GLDSTN, calls: VESTING })
  let rest = 0n
  VESTING.forEach((contract, i) => {
    const left = BigInt(balances[i]) - (bySource[contract.toLowerCase()] ?? 0n)
    if (left < 0n) throw new Error(`vested-stake ${contract} holds less GLDSTN than its seat holders' stake`)
    rest += left
  })
  api.addCGToken(GLDSTN_CG, toGldstn(rest))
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
  methodology: 'TVL is the underlying assets of the G-Funds: every token held in each fund\'s book plus idle USDG awaiting creation. For the gsHOOD short fund, the USDG its engine holds and posts as collateral in its Morpho Blue market is counted. The gHOOD3x leveraged fund\'s engine posts gHOOD fund shares as collateral and borrows USDG to buy them; those shares are not counted again, because their underlying is already in gHOOD\'s book. gUSDG (the USDG savings vault) counts its idle USDG and the cash in the lending market it supplies (supplied minus borrowed); the borrowed USDG (about 21.0K USDG on 2026-12-09) bought gHOOD shares through gHOOD3x, so it is already in gHOOD\'s book and is not reported again as borrowed. Fund and gUSDG share tokens are not counted. Staking is the GLDSTN that seat holders have staked, counted once per wallet across the seat\'s stake sources (the staking contract, the Booster and vested stake); it is the same figure as Goldstein\'s Board, and a wallet must hold a seat to stake. Unstake cooldowns and unclaimed rewards are not counted. Vesting is the GLDSTN in the vested-stake contracts that is not already in staking. GLDSTN is priced through its CoinGecko id. Pool2 is the Uniswap v4 positions staked in the fund pools\' LP rewards contracts (USDG side only, the fund-share side is already in TVL). The protocol-owned GLD/GLDSTN positions are treasury and are counted in the treasury adapter, not here.',
  robinhood: { tvl, staking, vesting, pool2 },
}
