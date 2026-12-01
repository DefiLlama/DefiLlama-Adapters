const { getLogs2 } = require('../helper/cache/getLogs')
const { getSqrtPriceX96AtTick } = require('../helper/utils/tick')

// Comfy runs its own PancakeSwap Infinity deployment on 0G. All pools live in this CLPoolManager.
// https://chainscan.0g.ai/address/0xaabd31f24914b48daea998e69683225e289d08b0
const manager = '0xaabd31f24914b48daea998e69683225e289d08b0'
// Every token launched on Comfy trades in a pool with this hook. Other pools are listed pairs.
// https://chainscan.0g.ai/address/0x809acd73ac30b4e2d2dfd7d35b1fda850dcd4334
const launchHook = '0x809acd73ac30b4e2d2dfd7d35b1fda850dcd4334'
const fromBlock = 45552804
const start = 1790588777 // 2026-09-28, manager deployment
const Q96 = 2n ** 96n

const isLaunchPool = (pool) => pool.hooks.toLowerCase() === launchHook

function amountsForLiquidity(sqrtPrice, sqrtLower, sqrtUpper, liquidity) {
  if (sqrtPrice <= sqrtLower) return [liquidity * Q96 * (sqrtUpper - sqrtLower) / sqrtLower / sqrtUpper, 0n]
  if (sqrtPrice >= sqrtUpper) return [0n, liquidity * (sqrtUpper - sqrtLower) / Q96]
  return [liquidity * Q96 * (sqrtUpper - sqrtPrice) / sqrtPrice / sqrtUpper, liquidity * (sqrtPrice - sqrtLower) / Q96]
}

const MAX_UINT256 = 2n ** 256n
const Q128 = 2n ** 128n
const sub256 = (a, b) => (a - b + MAX_UINT256) % MAX_UINT256

// Adds the tokens held by liquidity positions in the pools that `include` selects: principal plus
// uncollected LP fees, the same funds the Vault holds for those pools.
async function addPoolBalances(api, include) {
  const block = await api.getBlock()
  if (block < fromBlock) return
  // Use the SDK cache because the helper cache omits logs from the requested final block.
  const logs = (eventAbi) => getLogs2({ api, target: manager, fromBlock, toBlock: block, skipCache: true, eventAbi })

  const pools = new Map()
  for (const pool of await logs('event Initialize(bytes32 indexed id, address indexed currency0, address indexed currency1, address hooks, uint24 fee, bytes32 parameters, uint160 sqrtPriceX96, int24 tick)'))
    if (include(pool)) pools.set(pool.id.toLowerCase(), pool)
  if (!pools.size) return

  // A position is keyed by pool, owner, range and salt. Its owner is the ModifyLiquidity sender.
  const positions = new Map()
  for (const { id, sender, tickLower, tickUpper, salt } of await logs('event ModifyLiquidity(bytes32 indexed id, address indexed sender, int24 tickLower, int24 tickUpper, int256 liquidityDelta, bytes32 salt)')) {
    if (!pools.has(id.toLowerCase())) continue
    const position = { id: id.toLowerCase(), owner: sender, tickLower: Number(tickLower), tickUpper: Number(tickUpper), salt }
    positions.set(`${position.id}:${sender}:${tickLower}:${tickUpper}:${salt}`.toLowerCase(), position)
  }
  const ids = [...pools.keys()]
  const tickKeys = [...new Set([...positions.values()].flatMap((p) => [`${p.id}:${p.tickLower}`, `${p.id}:${p.tickUpper}`]))]

  const [slots, globals, ticks, infos] = await Promise.all([
    api.multiCall({ target: manager, calls: ids, abi: 'function getSlot0(bytes32 id) view returns (uint160 sqrtPriceX96, int24 tick, uint24 protocolFee, uint24 lpFee)' }),
    api.multiCall({ target: manager, calls: ids, abi: 'function getFeeGrowthGlobals(bytes32 id) view returns (uint256 feeGrowthGlobal0x128, uint256 feeGrowthGlobal1x128)' }),
    api.multiCall({
      target: manager, calls: tickKeys.map((key) => key.split(':')).map(([id, tick]) => ({ params: [id, tick] })),
      abi: 'function getPoolTickInfo(bytes32 id, int24 tick) view returns ((uint128 liquidityGross, int128 liquidityNet, uint256 feeGrowthOutside0X128, uint256 feeGrowthOutside1X128))',
    }),
    api.multiCall({
      target: manager, calls: [...positions.values()].map((p) => ({ params: [p.id, p.owner, p.tickLower, p.tickUpper, p.salt] })),
      abi: 'function getPosition(bytes32 id, address owner, int24 tickLower, int24 tickUpper, bytes32 salt) view returns ((uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128))',
    }),
  ])
  const state = new Map(ids.map((id, i) => [id, { sqrtPrice: BigInt(slots[i].sqrtPriceX96), tick: Number(slots[i].tick), global: [BigInt(globals[i][0]), BigInt(globals[i][1])], amounts: [0n, 0n] }]))
  const outside = new Map(tickKeys.map((key, i) => [key, [BigInt(ticks[i].feeGrowthOutside0X128), BigInt(ticks[i].feeGrowthOutside1X128)]]))

  ;[...positions.values()].forEach((p, i) => {
    const liquidity = BigInt(infos[i].liquidity)
    if (liquidity === 0n) return
    const pool = state.get(p.id)
    const principal = amountsForLiquidity(pool.sqrtPrice, getSqrtPriceX96AtTick(p.tickLower), getSqrtPriceX96AtTick(p.tickUpper), liquidity)
    const lower = outside.get(`${p.id}:${p.tickLower}`)
    const upper = outside.get(`${p.id}:${p.tickUpper}`)
    const last = [BigInt(infos[i].feeGrowthInside0LastX128), BigInt(infos[i].feeGrowthInside1LastX128)]
    for (const k of [0, 1]) {
      const below = pool.tick >= p.tickLower ? lower[k] : sub256(pool.global[k], lower[k])
      const above = pool.tick < p.tickUpper ? upper[k] : sub256(pool.global[k], upper[k])
      const inside = sub256(sub256(pool.global[k], below), above)
      pool.amounts[k] += principal[k] + liquidity * sub256(inside, last[k]) / Q128
    }
  })
  for (const [id, { amounts }] of state) {
    api.add(pools.get(id).currency0, amounts[0])
    api.add(pools.get(id).currency1, amounts[1])
  }
}

module.exports = { addPoolBalances, isLaunchPool, start }
