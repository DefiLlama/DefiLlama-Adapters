const { getLogs2 } = require('../helper/cache/getLogs')
const { chainConfig } = require('../helper/uniswapV4')
const { tickToPrice } = require('../helper/utils/tick')

// FOBO (https://fobo.fun): token launchpad on Robinhood Chain built on Uniswap v4 hooks.
// Contracts: https://github.com/fobodotfun/contracts
// Every launched token goes into a v4 pool its hook owns, paired with a quote asset (ETH, $FOBO or another allowed
// quote; the quote is always currency0). The hook owns every position: the launch curve (nine open-ended tranches) and
// the floor band, a single-tick wall of the paired asset under the price that the pool can always buy tokens back at.
// Only a factory's launch creates a pool (the hooks refuse any other initialize and any other liquidity), so the
// factories' TokenLaunched logs list every pool.
const STACKS = [
  { // open launches
    factory: '0xd7e538e98A208fD19e46bc549FF4710C33664e18',
    hook: '0x0Af57F62982D03066ef917AcAd87F771c06528Ec',
    fromBlock: 98531915,
  },
  { // agents-only launches
    factory: '0x15CabA42EE5CB1Bb9aE8aC5c109da9848B83e7c8',
    hook: '0xc9AC1cd282Ee34249f28BAD57C656854009d68eC',
    fromBlock: 122519241,
  },
]
const tokenLaunchedAbi = 'event TokenLaunched(address indexed token, bytes32 indexed poolId, address indexed creator, address quote, int24 tickStart, uint256 devBuyTokens, string name, string ticker, string metadataURI)'
const FOBO = '0x000DE658153f47f23e92973C8EB1e89762703676'
const FOBO_GECKO_ID = 'fobo'

const MIN_TICK = -887220 // lowest usable tick at tick spacing 60: the lower edge of every tranche
const SPACING = 60 // the floor band is [tickF, tickF + 60]
const N_TRANCHES = 9
// tranche i's position is [MIN_TICK, tickStart - TOP_OFF[i]] until the floor passes its start and it is merged into
// tranche 0 ([MIN_TICK, tickF]); libraries/Curve.sol
const TOP_OFF = [0, 115140, 138180, 161160, 184200, 207240, 230280, 253320, 276300]

const poolsAbi = 'function pools(bytes32) view returns (address token, address creator, uint40 launchedAt, int24 tickStart, int24 tickF, int24 refTick, uint64 refBlock, uint64 lastRaiseBlock, uint128 snipePot, uint128 snipeReleased, uint8 merged, uint128 liqBand, uint256 pot, uint256 creatorOwed, uint256 reserve)'
const trancheOfAbi = 'function trancheOf((address currency0, address currency1, uint24 fee, int24 tickSpacing, address hooks) key, uint256 i) view returns (int24 top, uint128 liquidity)'
const getSlot0Abi = 'function getSlot0(bytes32 poolId) view returns (uint160 sqrtPriceX96, int24 tick, uint24 protocolFee, uint24 lpFee)'

// quote (currency0) held by a position [lower, upper] with liquidity `liq` at sqrt price `sp`
function quoteInRange(liq, lower, upper, sp) {
  const a = tickToPrice(lower / 2)
  const b = tickToPrice(upper / 2)
  if (sp >= b) return 0
  return Number(liq) * (1 / Math.max(sp, a) - 1 / b)
}

// the paired asset each FOBO pool holds: quote in the launch curve and the floor band, plus the floor money the hook
// keeps as PoolManager claims until the floor uses it (pot, and the snipe tax still vesting into it). Fees owed to
// creators, the team and partners are not counted. Launched tokens are not counted.
const cache = {}
async function getPoolQuotes(api) {
  const block = await api.getBlock()
  const key = `${api.chain}-${block}`
  if (!cache[key]) cache[key] = _getPoolQuotes(api, block)
  return cache[key]
}

async function _getPoolQuotes(api, block) {
  const { stateView } = chainConfig[api.chain]
  const pools = []
  for (const { factory, hook, fromBlock } of STACKS) {
    if (block < fromBlock) continue
    const launches = await getLogs2({ api, target: factory, eventAbi: tokenLaunchedAbi, fromBlock })
    launches.forEach((l) => pools.push({ id: l.poolId, token0: l.quote, token1: l.token, hook }))
  }
  if (!pools.length) return []

  const states = await api.multiCall({ abi: poolsAbi, calls: pools.map((p) => ({ target: p.hook, params: [p.id] })) })
  const slot0s = await api.multiCall({ abi: getSlot0Abi, target: stateView, calls: pools.map((p) => p.id) })

  // tranche 0 always; a tranche not yet merged only when the price has passed its start (else it holds no quote)
  const trancheCalls = []
  pools.forEach((p, i) => {
    const s = states[i]
    const tick = Number(slot0s[i].tick)
    for (let t = 0; t < N_TRANCHES; t++) {
      if (t > 0 && (t <= Number(s.merged) || tick >= Number(s.tickStart) - TOP_OFF[t])) continue
      trancheCalls.push({ pool: i, t })
    }
  })
  const tranches = await api.multiCall({
    abi: trancheOfAbi,
    calls: trancheCalls.map(({ pool, t }) => {
      const p = pools[pool]
      return { target: p.hook, params: [[p.token0, p.token1, 0, SPACING, p.hook], t] }
    }),
  })

  const result = pools.map((p, i) => {
    const s = states[i]
    const sp = Number(BigInt(slot0s[i].sqrtPriceX96)) / 2 ** 96
    const tickF = Number(s.tickF)
    const floorMoney = BigInt(s.pot) + BigInt(s.snipePot) - BigInt(s.snipeReleased)
    let amount = Number(floorMoney) + quoteInRange(s.liqBand, tickF, tickF + SPACING, sp)
    return { quote: p.token0, token: p.token1, amount, sp }
  })
  tranches.forEach(({ top, liquidity }, j) => {
    const r = result[trancheCalls[j].pool]
    r.amount += quoteInRange(liquidity, MIN_TICK, Number(top), r.sp)
  })
  return result
}

// paired assets in every pool, $FOBO's own pool included (its paired asset is not the protocol's token), except
// pools paired with $FOBO
async function tvl(api) {
  const pools = await getPoolQuotes(api)
  pools.forEach(({ quote, amount }) => {
    if (quote.toLowerCase() === FOBO.toLowerCase()) return
    api.add(quote, amount)
  })
}

// the protocol's own token held as a paired asset: $FOBO paired with launched tokens
async function staking(api) {
  const pools = await getPoolQuotes(api)
  pools.forEach(({ quote, amount }) => {
    if (quote.toLowerCase() === FOBO.toLowerCase()) api.add(quote, amount)
  })
}

module.exports = {
  doublecounted: true,
  methodology: 'TVL is the paired asset (ETH and other allowed quote assets) held in every FOBO Uniswap v4 pool, read on chain from the FOBO hooks and the PoolManager: the paired asset in the launch curve and in the floor band (the price the pool can always buy tokens back at), plus floor money the hooks hold for the floor until it is used. Launched tokens are not counted, nor are fees owed to creators, the team, partners or referrers. Staking is the $FOBO paired with launched tokens, since $FOBO is the protocol token. Pools live in the Uniswap v4 PoolManager, so the listing is marked doublecounted.',
  start: '2026-10-26',
  robinhood: {
    tvl,
    staking,
  },
}
