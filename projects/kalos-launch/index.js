const ADDRESSES = require('../helper/coreAssets.json')
const { getLogs2 } = require('../helper/cache/getLogs')
const { addUniV4PoolReserves } = require('../helper/uniswapV4')
const { sumTokens2 } = require('../helper/unwrapLPs')

// Kalos Launch (https://m.kalos.fun): Kalos's multi-chain coin launchpad. Every coin trades in one Uniswap v4 pool per
// chain, against the chain's native coin or USDC, behind the KalosLaunchHook (same address on every chain). The hook
// refuses any pool it did not open itself and opens pools only for the Kalos Launch factory; it seeds each pool with the
// coin's chain share as one position it owns and can never remove, and emits PoolCreated. So every pool in the hook's
// PoolCreated logs is a Kalos Launch pool and no pool is hardcoded. The pools are read from the hook's own logs rather than
// the PoolManager's Initialize logs: the hook is days old, so the scan stays small. The tokens sit in the shared Uniswap v4
// PoolManager, which uniswap-v4 also counts. Contracts: https://www.kalos.fun/learn/contracts ; hook source:
// https://github.com/fugakux/kalos-launch-hook
const HOOK = '0x9Ab821DF794d93F985bbA88691684EC4234B65CF' // KalosLaunchHook
const FACTORY = '0x1331Ede3432dD5E71a0E84921541951624Bad62E' // KalosLaunchFactory: holds what buyers deposit for launch co-buys
const KALOS = '0xE792555c82f3992D33311C6F81aC27d6F0B44384' // $KALOS, Kalos's own token, launched on Kalos Launch
// stKalos: Kalos's $KALOS lock-staking (1, 4 or 12 weeks), on Elysium only. Part of the $KALOS pools' fees goes to
// KalosBuyBurn, which buys $KALOS and gives part of it to stakers (fees/kalos-launch in dimension-adapters).
const STKALOS = '0x0F972A7C0F901c77D9CE1D24B2a83911720ec5a0'

const poolCreatedAbi = 'event PoolCreated(bytes32 indexed id, address indexed coin, address indexed factory, address pair, uint160 sqrtPriceX96, uint8 tier, uint24 fee, uint24 protocolFee, uint24 antiSnipeFee, uint16 antiSnipeSeconds, address[] recipients, uint16[] shares)'

// fromBlock: at or before the hook's deployment on that chain (2026-12-06; Ink 2026-12-20). stateView: Uniswap's v4 StateView.
// pairs: the pair assets a launch can use there (the native coin, and USDC where it is offered).
const config = {
  elysium: { fromBlock: 18426254, stateView: '0x27eD73aE0652fdCf71d6793412A7525f32bE9dfE', pairs: [ADDRESSES.null, ADDRESSES.elysium.USDC] },
  robinhood: { fromBlock: 131375003, stateView: '0xF3334192D15450CdD385c8B70e03f9A6bD9E673b', pairs: [ADDRESSES.null] },
  bsc: { fromBlock: 137745959, stateView: '0xd13Dd3D6E93f276FAfc9Db9E6BB47C1180aeE0c4', pairs: [ADDRESSES.null, ADDRESSES.bsc.USDC] },
  base: { fromBlock: 66810810, stateView: '0xA3c0c9b65baD0b08107Aa264b0f3dB444b867A71', pairs: [ADDRESSES.null, ADDRESSES.base.USDC] },
  hyperliquid: { fromBlock: 53167292, stateView: '0x1656326235cb9E34Cb58CaDe53AE30789AB32A1A', pairs: [ADDRESSES.null, ADDRESSES.hyperliquid.USDC] },
  ink: { fromBlock: 64236101, stateView: '0x76Fd297e2D437cd7f76d50F01AfE6160f86e9990', pairs: [ADDRESSES.null] },
}

// every Kalos Launch pool on the chain, from the hook's own PoolCreated logs; the tick spacing is the launch factory's
async function getPools(api) {
  const { fromBlock } = config[api.chain]
  const logs = await getLogs2({ api, target: HOOK, eventAbi: poolCreatedAbi, fromBlock })
  const factories = [...new Set(logs.map((log) => log.factory.toLowerCase()))]
  const spacings = await api.multiCall({ abi: 'int24:tickSpacing', calls: factories })
  const spacingOf = Object.fromEntries(factories.map((factory, i) => [factory, Number(spacings[i])]))
  return logs.map((log) => {
    const coin = log.coin.toLowerCase()
    const pair = log.pair.toLowerCase()
    // v4 orders a pool's currencies by address; native (0x0) is always currency0
    const [token0, token1] = BigInt(pair) < BigInt(coin) ? [pair, coin] : [coin, pair]
    return { id: log.id, coin, pair, token0, token1, spacing: spacingOf[log.factory.toLowerCase()] }
  })
}

const isKalosPair = (pool) => pool.pair === KALOS.toLowerCase()

// Only the pair side is counted. The other side is the launched coin's own supply, seeded by the hook
// as one locked single-sided position: it is not deposited value.
async function addPairSide(api, pools) {
  await addUniV4PoolReserves({ api, pools, stateView: config[api.chain].stateView })
  new Set(pools.map((pool) => pool.coin)).forEach((coin) => api.removeTokenBalance(coin))
}

async function tvl(api) {
  await addPairSide(api, (await getPools(api)).filter((pool) => !isKalosPair(pool)))
  // buyers' deposits waiting in the factory for launch co-buys
  return sumTokens2({ api, owner: FACTORY, tokens: config[api.chain].pairs })
}

async function staking(api) {
  await addPairSide(api, (await getPools(api)).filter(isKalosPair))
  // the $KALOS held by stKalos: the stakes, plus the rewards it holds for its stakers until they claim them
  if (api.chain === 'elysium') await api.sumTokens({ owner: STKALOS, tokens: [KALOS] })
}

module.exports = {
  doublecounted: true, // the pools live in the Uniswap v4 PoolManager, which the uniswap-v4 adapter counts too
  methodology: 'TVL is the native coin and USDC in Kalos Launch pools, the Uniswap v4 pools of coins launched on Kalos Launch (found from the KalosLaunchHook\'s PoolCreated events; reserves rebuilt on chain from tick liquidity and the current price via StateView), plus buyers\' deposits held by the Kalos Launch factory for launch co-buys. The launched coins\' own supply, seeded by the hook as a locked single-sided position, and fees not yet collected are not counted. Staking is the $KALOS (Kalos\'s own token) held by stKalos, Kalos\'s $KALOS staking contract on Elysium (the stakes and the rewards it holds for stakers), plus $KALOS used as the pair asset in launch pools. The pools sit in the Uniswap v4 PoolManager, so the TVL is double counted with Uniswap v4.',
  start: '2026-12-06',
}

Object.keys(config).forEach((chain) => {
  module.exports[chain] = { tvl, staking }
})
