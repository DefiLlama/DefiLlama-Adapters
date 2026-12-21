// Octopad: a meme token launchpad on Ink. Every launch is paired with ETH (held as WETH) or a tokenized stock (xStock).
// v1 launches trade on a bonding curve inside their pair contract. v2 launches are born in their own Uniswap v4 pool:
// the pair contract (the pool's hook) owns two positions in it, the curve and the rest of the supply above it, and has
// no way to remove them, so that liquidity is locked for good.
const PAD = '0x5ceE8FBd2613dCd57721f38D1352271340325723' // v1
const PAD2 = '0x2acF749f19F153008fB91Fc282AE1f1D74DEeB9E' // v2
const POOL_MANAGER = '0x360E68faCcca8cA495c1B759Fd9EEe466db9FB32'
const STATE_VIEW = '0x76Fd297e2D437cd7f76d50F01AfE6160f86e9990'
const WETH = '0x4200000000000000000000000000000000000006'
// OCTO, Octopad's own coin, in a Uniswap v3 pool whose liquidity is locked in the OctoV3Pool contract
const OCTO_V3_POOL = '0x751be6116B2279D4d6E8e449Da5b0Ce54296c166'

const stockAbi = 'function stocks() view returns ((address hook, address token, uint96 minRaise, uint96 maxRaise, uint128 priceUsd, uint128 claimAmount, string symbol, string name, bool active, bool mock)[])'
const abi = {
  stocks: stockAbi,
  total: 'function total() view returns (uint256)',
  list: 'function list(uint256 skip, uint256 take) view returns ((address hook, uint256 id, string name, string ticker, bool hidden, uint256 spot, (address token, address creator, address meta, uint40 createdAt, uint16 creatorFeeSplitBps, bool finalized, uint16 buybackBps, uint16 holderBps, uint128 targetRaise, uint128 raised, uint128 saleSupply, uint128 sold, uint128 x, uint128 y, uint128 volume) launch)[])',
  ranges: 'function ranges(uint256) view returns (int24 curveLo, int24 curveHi, int24 restLo, int24 restHi, bool tokenIs0, uint128 curveLiq, uint128 restLiq)',
  poolKey: 'function poolKey(uint256 id) view returns ((address currency0, address currency1, uint24 fee, int24 tickSpacing, address hooks))',
  quote: 'function quote() view returns (address)',
  getSlot0: 'function getSlot0(bytes32 poolId) view returns (uint160 sqrtPriceX96, int24 tick, uint24 protocolFee, uint24 lpFee)',
  balanceOf6909: 'function balanceOf(address owner, uint256 id) view returns (uint256)',
}

const { ethers } = require('ethers')
const Q96 = 2 ** 96
const sqrtAt = (tick) => Math.sqrt(1.0001 ** Number(tick)) * Q96
// token0 and token1 held by a position of liquidity L between two ticks at the price sqrtP (Q96)
function amounts(sqrtP, lo, hi, L) {
  const a = sqrtAt(lo), b = sqrtAt(hi), p = Math.min(Math.max(sqrtP, a), b), l = Number(L)
  return [l * (b - p) * Q96 / (p * b), l * (p - a) / Q96]
}
const poolId = (k) => ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(['address', 'address', 'uint24', 'int24', 'address'], [k.currency0, k.currency1, k.fee, k.tickSpacing, k.hooks]))
const asToken = (t) => (t === ethers.ZeroAddress ? WETH : t) // native ETH pools are counted as WETH

async function tvl(api) {
  // v1: the quote token held by each pair contract (curve reserves, fees and buybacks not yet paid out)
  const pairs = await api.call({ target: PAD, abi: abi.stocks })
  await api.sumTokens({ tokensAndOwners: pairs.map((p) => [p.token, p.hook]) })

  // v2: the quote side of each launch's two locked positions, plus what each pair contract holds in the PoolManager
  const hooks2 = new Set((await api.call({ target: PAD2, abi: abi.stocks })).map((s) => s.hook.toLowerCase()))
  const total = Number(await api.call({ target: PAD2, abi: abi.total }))
  const items = []
  for (let skip = 0; skip < total; skip += 100) items.push(...await api.call({ target: PAD2, abi: abi.list, params: [skip, 100] }))
  const launches = items.filter((i) => hooks2.has(i.hook.toLowerCase()))
  const calls = launches.map((i) => ({ target: i.hook, params: [i.id] }))
  const [ranges, keys] = await Promise.all([api.multiCall({ abi: abi.ranges, calls }), api.multiCall({ abi: abi.poolKey, calls })])
  const slots = await api.multiCall({ target: STATE_VIEW, abi: abi.getSlot0, calls: keys.map((k) => poolId(k)) })
  launches.forEach((_, k) => {
    const r = ranges[k], key = keys[k], sp = Number(slots[k].sqrtPriceX96)
    const quoteIs0 = !r.tokenIs0, quoteToken = asToken(quoteIs0 ? key.currency0 : key.currency1)
    let q = 0
    for (const [lo, hi, L] of [[r.curveLo, r.curveHi, r.curveLiq], [r.restLo, r.restHi, r.restLiq]]) {
      const [a0, a1] = amounts(sp, lo, hi, L)
      q += quoteIs0 ? a0 : a1
    }
    api.add(quoteToken, BigInt(Math.floor(q)).toString())
  })
  const hookList = [...hooks2]
  const quotes = await api.multiCall({ abi: abi.quote, calls: hookList })
  const held = await api.multiCall({ target: POOL_MANAGER, abi: abi.balanceOf6909, calls: hookList.map((h, k) => ({ params: [h, BigInt(quotes[k]).toString()] })) })
  hookList.forEach((_, k) => api.add(asToken(quotes[k]), held[k]))
}

// the ETH side of OCTO's own pool
async function pool2(api) {
  return api.sumTokens({ owner: OCTO_V3_POOL, tokens: [WETH] })
}

module.exports = {
  doublecounted: true,
  methodology: 'TVL is the quote token (ETH or a tokenized stock) Octopad holds for its launches on Ink. v1: what each pair contract holds (bonding curve reserves, fees and buybacks not yet paid out). v2: the quote side of each launch\'s two Uniswap v4 positions, which its pair contract owns and cannot remove, plus the fees and buybacks it holds in the PoolManager. Launch tokens themselves are not counted. The v2 liquidity also sits in Uniswap v4, so it is marked double counted. Pool2 is the ETH in the Uniswap v3 pool of OCTO, Octopad\'s own coin, whose liquidity is locked.',
  start: '2026-12-18',
  ink: { tvl, pool2 },
}
