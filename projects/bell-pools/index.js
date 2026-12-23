const { getLogs2 } = require('../helper/cache/getLogs')
const { addUniV4PoolReserves } = require('../helper/uniswapV4')

// Legacy stack: earlier BELL pools deployed on BELL's separate Uniswap v4 PoolManager.
const LEGACY_POOL_MANAGER = '0x8b26FEfa276860592D45114Cb30B335DdDd87B56'
const LEGACY_STATE_VIEW = '0x840da6739baebfe1bd3a6dfb2f8544883828d463'
const LEGACY_FROM_BLOCK = 102269278

const LEGACY_FACTORIES = [
  '0x242fc7068cfa0616e95471bf7de82fbae84ff7fb',
  '0x2fcd196c50e348fbfe48a9d2a10776eee70d49a2',
  '0x5bf1aa3913c59215ea90a3fb9482bf6f32d8152b',
  '0xed367cd54af9eafa0e7512555f5f8bf77a0a2090',
  '0xf677edc6346be53686e6dd42374a744cab9d0a5b',
  '0x675482e99a5f3c848c7d8e22c68c593bd70a6f02',
  '0x7bd927dbe86fe403463e543cad2804386b66e730',
  '0xdc830f83d4f7cd13e24a8f512c0fbf92ea5228a8',
  '0xcf3e5c2ae1915631055ca47aaf353f4d2743af50',
  '0xf6b38e322ce6d8f9f836921278e13ae55f525569',
  '0x86e770e2f2b7fb9511bc5901dcdec12e0b916a91',
]

// BELL v7.1 stack: single shared hook on the canonical Uniswap v4 PoolManager on Robinhood Chain.
const CANONICAL_POOL_MANAGER = '0x8366a39CC670B4001A1121B8F6A443A643e40951'
const CANONICAL_STATE_VIEW = '0xf3334192d15450cdd385c8b70e03f9a6bd9e673b'
const V7_FACTORY = '0x1564ebA555b7a55FFd9A475bdB609fCf21065C84'
const V7_HOOK = '0xD43DaE57533E3623bE30eBe4B5806C3BB8d5eCC0'
const V7_FROM_BLOCK = 140142000

const poolCreated = 'event PoolCreated(address indexed hook, bytes32 indexed poolId, bytes32 configHash, address indexed creator, address recipient)'
const initialize = 'event Initialize(bytes32 indexed id, address indexed currency0, address indexed currency1, uint24 fee, int24 tickSpacing, address hooks, uint160 sqrtPriceX96, int24 tick)'

async function tvl(api) {
  // 1. Legacy pools on BELL's separate PoolManager
  const legacyCreated = []
  for (const target of LEGACY_FACTORIES) {
    legacyCreated.push(...await getLogs2({ api, target, eventAbi: poolCreated, fromBlock: LEGACY_FROM_BLOCK }))
  }
  const legacyIds = new Set(legacyCreated.map((log) => log.poolId.toLowerCase()))
  const legacyInit = await getLogs2({ api, target: LEGACY_POOL_MANAGER, eventAbi: initialize, fromBlock: LEGACY_FROM_BLOCK, extraKey: 'bell-init' })
  const legacyPools = legacyInit
    .filter((log) => legacyIds.has(log.id.toLowerCase()))
    .map((log) => ({ id: log.id, token0: log.currency0, token1: log.currency1, spacing: Number(log.tickSpacing) }))
  if (legacyPools.length > 0) {
    await addUniV4PoolReserves({ api, pools: legacyPools, stateView: LEGACY_STATE_VIEW })
  }

  // 2. BELL v7.1 shared-hook pools on the canonical Uniswap v4 PoolManager
  const v7Created = await getLogs2({ api, target: V7_FACTORY, eventAbi: poolCreated, fromBlock: V7_FROM_BLOCK, extraKey: 'bell-v7-created' })
  const v7Ids = new Set(v7Created.map((log) => log.poolId.toLowerCase()))
  if (v7Ids.size > 0) {
    const v7Init = await getLogs2({ api, target: CANONICAL_POOL_MANAGER, eventAbi: initialize, fromBlock: V7_FROM_BLOCK, extraKey: 'bell-v7-init' })
    const v7Pools = v7Init
      .filter((log) => v7Ids.has(log.id.toLowerCase()) && log.hooks.toLowerCase() === V7_HOOK.toLowerCase())
      .map((log) => ({ id: log.id, token0: log.currency0, token1: log.currency1, spacing: Number(log.tickSpacing) }))
    if (v7Pools.length > 0) {
      await addUniV4PoolReserves({ api, pools: v7Pools, stateView: CANONICAL_STATE_VIEW })
    }
  }
}

module.exports = {
  methodology: 'Tokens held by liquidity positions across BELL pools on Robinhood Chain: legacy pools on BELL PoolManager plus BELL v7.1 shared-hook pools on the canonical Uniswap v4 PoolManager, rebuilt from tick data and live prices. Upstairs settlements hold no funds. Specialist bonds are not counted.',
  start: '2026-11-02',
  // Set true because BELL v7.1 liquidity sits inside the canonical Uniswap v4 PoolManager already indexed by the uniswap-v4 adapter.
  doublecounted: true,
  robinhood: { tvl },
}
