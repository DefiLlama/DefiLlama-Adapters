const { ethers } = require('ethers')
const { nullAddress, sumTokens2, addUniV3LikePosition } = require('../helper/unwrapLPs')
const { getLogs } = require('../helper/cache/getLogs')

// Tidewell: automated Uniswap v3/v4 liquidity vaults on Robinhood Chain (https://tidewellfi.app).
// Every user gets their own vault clone from a factory. A vault holds the user's Uniswap position NFTs
// (one per position, or one per band for shaped positions) plus tokens waiting to be reinvested.
// Range Orders are one-sided liquidity orders (one Uniswap position per band), held by one contract per Uniswap version.
// Staking pools let projects reward holders: anyone can stake the pool's token.
// Contracts: https://github.com/tidewellfi/tidewell-contracts
const FACTORIES = [
  '0xD4015691BCA893a8B4D50A15B4fdA5151b7CAa11', // vaults (single range)
  '0x413fC35319A01aE74f14Ad211CCBD907dee2bB02', // shaped vaults (liquidity spread over bands)
  '0xf4F3cFA1E45D4f450581011D741A36D4BC09839B', // shaped vaults, second version
  '0xf7ADE1DF9ff8D214c53B1783bd6A1eC0A7dc082e', // bundle vaults (several pools in one deposit, v4 only)
]
const SINGLE_FACTORY = FACTORIES[0]
const BUNDLE_FACTORY = FACTORIES[3]
const FROM_BLOCK = 108830067
const RANGE_ORDERS_V3 = '0x4B150E0C7f6eE9Bea8309C7161B06b2Da24a85d3'
const RANGE_ORDERS_V4 = '0x8CA8D8195C9909C9C1061a6E19a1F6B6253446C6'
const STAKING_POOLS = '0x58588960bB779AD02545Cfe804a25E95C148D9c0'
// Blocks by which these contracts were live: before that there is nothing to count.
const RANGE_ORDERS_LIVE = 132460000
const STAKING_POOLS_LIVE = 136400000
const STATE_VIEW = '0xF3334192D15450CdD385c8B70e03f9A6bD9E673b'
const KIND_V4 = 1

const TIDE = '0x5dd89189769deB28E1e24fB8623e28856B6B5300'
const THE_WELL = '0xD5277bae0AdA4ce2FBFD9dd2c6bA4289907fB5fb' // TIDE staking

const settings = 'tuple(int24 minWidth, int24 maxWidth, uint32 cooldown, uint16 compoundBps, uint16 slippageBps, uint8 rule)'
const shapedSettings = 'tuple(int24 minWidth, int24 maxWidth, uint32 cooldown, uint16 compoundBps, uint16 slippageBps, uint8 rule, uint32 outDelay)'
const poolKey = 'tuple(address currency0, address currency1, uint24 fee, int24 tickSpacing, address hooks)'
const abis = {
  vaultCreated: 'event VaultCreated(address indexed user, uint8 kind, address vault)',
  positionIds: 'function positionIds() view returns (uint256[])',
  v3: `function getPosition(uint256 id) view returns (tuple(uint256 tokenId, address pool, address token0, address token1, uint24 fee, int24 tickSpacing, uint32 lastMove, ${settings}))`,
  v4: `function getPosition(uint256 id) view returns (tuple(uint256 tokenId, ${poolKey} key, int24 tickLower, int24 tickUpper, uint32 lastMove, ${settings}))`,
  v3Shaped: `function getPosition(uint256 id) view returns (tuple(uint256 tokenId, address pool, address token0, address token1, uint24 fee, int24 tickSpacing, int24 tickLower, int24 tickUpper, uint32 lastMove, uint32 lastCompound, uint8 shape, ${shapedSettings}))`,
  v4Shaped: `function getPosition(uint256 id) view returns (tuple(uint256 tokenId, ${poolKey} key, int24 tickLower, int24 tickUpper, uint32 lastMove, uint32 lastCompound, uint8 shape, ${shapedSettings}))`,
  v4Bundle: `function getPosition(uint256 id) view returns (tuple(uint256 tokenId, ${poolKey} key, int24 tickLower, int24 tickUpper, uint32 lastMove, uint32 lastCompound, uint8 shape, uint16 feeBps, ${shapedSettings}))`,
  nextId: 'uint256:nextId',
  orderOf: 'function orderOf(uint256 id) view returns (tuple(address owner, address token, address quote, bool buy, bool depositIs0, uint8 shape, uint8 bands, uint8 closed, uint8 status, int24 lower, int24 upper, uint24 fee, int24 spacing, address pool, uint256 deposit, uint256 heldQuote, uint256 heldToken, uint256 feesQuote, uint256 feesToken))',
  bandTicks: 'function bandTicks(uint256 id, uint256 k) view returns (int24 lo, int24 hi)',
  bandLiquidity: 'function bandLiquidity(uint256 id, uint256 k) view returns (uint128)',
  bandTokenId: 'function bandTokenId(uint256 id, uint256 k) view returns (uint256)',
  getSlot0: 'function getSlot0(bytes32 poolId) view returns (uint160 sqrtPriceX96, int24 tick, uint24 protocolFee, uint24 lpFee)',
  poolCount: 'uint256:poolCount',
  getPools: 'function getPools(uint256 start, uint256 count) view returns (tuple(uint256 id, address creator, address pendingCreator, address stakeToken, address rewardToken, uint32 streamDuration, uint32 lockDuration, uint8 status, uint64 periodFinish, uint256 rewardPerSecond, uint256 totalStaked, uint256 rewardBudget, uint256 toStream, uint256 totalDeposited)[])',
}

// Number of Uniswap positions (bands) behind one shaped position; see Shapes.bands in the contracts.
function bands(shape) {
  shape = Number(shape)
  if ((shape & 3) === 0) return 1
  const n = shape >> 2
  return n === 0 ? 7 : n
}

async function vaults(api) {
  const out = []
  for (const factory of FACTORIES) {
    const logs = await getLogs({ api, target: factory, eventAbi: abis.vaultCreated, onlyArgs: true, fromBlock: FROM_BLOCK })
    logs.forEach(l => out.push({ vault: l.vault, v4: Number(l.kind) === KIND_V4, suffix: factory === SINGLE_FACTORY ? '' : factory === BUNDLE_FACTORY ? 'Bundle' : 'Shaped' }))
  }
  return out
}

// Range Orders: the open bands at the current pool price, plus what waits in the contract for the owner.
async function rangeOrders(api, target) {
  if (await api.getBlock() < RANGE_ORDERS_LIVE) return
  const v4 = target === RANGE_ORDERS_V4
  const nextId = await api.call({ abi: abis.nextId, target })
  const ids = Array.from({ length: Number(nextId) - 1 }, (_, i) => i + 1)
  const orders = await api.multiCall({ abi: abis.orderOf, calls: ids, target })
  const open = orders.map((o, i) => ({ ...o, id: ids[i] })).filter(o => Number(o.status) === 1 || Number(o.status) === 2)
  open.forEach(o => {
    api.add(o.quote, o.heldQuote)
    api.add(o.token, o.heldToken)
  })
  const calls = open.filter(o => Number(o.status) === 1).flatMap(o => Array.from({ length: Number(o.bands) }, (_, k) => ({ o, params: [o.id, k] })))
  if (!calls.length) return
  const bandCalls = calls.map(c => ({ target, params: c.params }))
  const liquidity = await api.multiCall({ abi: abis.bandLiquidity, calls: bandCalls })

  if (!v4) {
    // On v3 every open band is an NFT. Only the ones that belong to an order count.
    const tokenIds = await api.multiCall({ abi: abis.bandTokenId, calls: bandCalls.filter((_, i) => Number(liquidity[i])) })
    if (tokenIds.length) await sumTokens2({ api, owner: target, resolveUniV3: true, uniV3ExtraConfig: { positionIds: tokenIds } })
    return
  }

  const sorted = o => BigInt(o.quote) < BigInt(o.token) ? [o.quote, o.token] : [o.token, o.quote]
  // These pools never have a hook.
  const poolId = o => ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(['address', 'address', 'uint24', 'int24', 'address'], [...sorted(o), o.fee, o.spacing, nullAddress]))
  const [ticks, slots] = await Promise.all([
    api.multiCall({ abi: abis.bandTicks, calls: bandCalls }),
    api.multiCall({ abi: abis.getSlot0, calls: calls.map(c => poolId(c.o)), target: STATE_VIEW }),
  ])
  // The exact price as a tick with decimals: the whole tick can be one too low right at the edge of a band.
  const exactTick = slot => 2 * Math.log(Number(slot.sqrtPriceX96) / 2 ** 96) / Math.log(1.0001)
  calls.forEach(({ o }, i) => {
    if (!Number(liquidity[i])) return
    const [token0, token1] = sorted(o)
    addUniV3LikePosition({ api, token0, token1, liquidity: Number(liquidity[i]), tickLower: Number(ticks[i].lo), tickUpper: Number(ticks[i].hi), tick: exactTick(slots[i]) })
  })
}

async function stakingPools(api) {
  if (await api.getBlock() < STAKING_POOLS_LIVE) return { tide: [], others: [] }
  const count = await api.call({ abi: abis.poolCount, target: STAKING_POOLS })
  const pools = Number(count) ? await api.call({ abi: abis.getPools, target: STAKING_POOLS, params: [1, count] }) : []
  const isTide = p => p.stakeToken.toLowerCase() === TIDE.toLowerCase()
  return { tide: pools.filter(isTide), others: pools.filter(p => !isTide(p)) }
}

async function tvl(api) {
  const all = await vaults(api)
  const ids = await api.multiCall({ abi: abis.positionIds, calls: all.map(v => v.vault) })

  const calls = { v3: [], v4: [], v3Shaped: [], v4Shaped: [], v4Bundle: [] }
  all.forEach((v, i) => {
    const type = (v.v4 ? 'v4' : 'v3') + v.suffix
    for (const id of ids[i]) calls[type].push({ target: v.vault, params: [id] })
  })
  const read = (type) => calls[type].length ? api.multiCall({ abi: abis[type], calls: calls[type] }) : []
  const [p3, p4, p3s, p4s, p4b] = await Promise.all([read('v3'), read('v4'), read('v3Shaped'), read('v4Shaped'), read('v4Bundle')])

  // Tokens waiting in the vaults (unplaced amounts, fees not yet reinvested).
  const tokensAndOwners = []
  p3.forEach((p, i) => tokensAndOwners.push([p.token0, calls.v3[i].target], [p.token1, calls.v3[i].target]))
  p3s.forEach((p, i) => tokensAndOwners.push([p.token0, calls.v3Shaped[i].target], [p.token1, calls.v3Shaped[i].target]))
  p4.forEach((p, i) => tokensAndOwners.push([p.key.currency0, calls.v4[i].target], [p.key.currency1, calls.v4[i].target]))
  p4s.forEach((p, i) => tokensAndOwners.push([p.key.currency0, calls.v4Shaped[i].target], [p.key.currency1, calls.v4Shaped[i].target]))
  p4b.forEach((p, i) => tokensAndOwners.push([p.key.currency0, calls.v4Bundle[i].target], [p.key.currency1, calls.v4Bundle[i].target]))

  // Uniswap v4 position ids: one per position, or tokenId .. tokenId + bands - 1 for a shaped one.
  const v4Ids = []
  p4.forEach(p => v4Ids.push(p.tokenId))
  p4s.concat(p4b).forEach(p => { for (let i = 0; i < bands(p.shape); i++) v4Ids.push((BigInt(p.tokenId) + BigInt(i)).toString()) })

  const v3Owners = all.filter(v => !v.v4).map(v => v.vault)

  await sumTokens2({
    api,
    tokensAndOwners,
    owners: v3Owners,
    resolveUniV3: v3Owners.length > 0,
    blacklistedTokens: [TIDE], // own token is not tvl
  })
  if (v4Ids.length) await sumTokens2({ api, resolveUniV4: true, uniV4ExtraConfig: { positionIds: v4Ids }, blacklistedTokens: [TIDE] })

  await rangeOrders(api, RANGE_ORDERS_V3)
  await rangeOrders(api, RANGE_ORDERS_V4)
  api.removeTokenBalance(TIDE) // own token is not tvl

  const { others } = await stakingPools(api)
  others.forEach(p => api.add(p.stakeToken, p.totalStaked))
}

// TIDE staked in The Well and in the staking pools. Its contract has no price on DefiLlama yet, its CoinGecko id does.
async function staking(api) {
  const [well, { tide }] = await Promise.all([api.call({ abi: 'erc20:balanceOf', target: TIDE, params: THE_WELL }), stakingPools(api)])
  const total = tide.reduce((sum, p) => sum + BigInt(p.totalStaked), BigInt(well))
  api.addCGToken('tidewell', Number(total) / 1e18)
}


module.exports = {
  methodology: 'TVL is the liquidity in every Tidewell vault: the Uniswap v3 and v4 positions each vault holds (one per position, or one per band for shaped positions), valued at the current pool price, plus tokens waiting in the vaults to be reinvested. It also counts the open Range Orders and the tokens staked in the staking pools of projects. TIDE is excluded from tvl. Staking is TIDE staked in The Well and in the staking pools.',
  doublecounted: true, // the liquidity sits in Uniswap pools
  robinhood: {
    tvl,
    staking,
  },
}
