const { getLogs2 } = require('../helper/cache/getLogs')
const { addUniV4PoolReserves } = require('../helper/uniswapV4')

// BELL runs Uniswap v4 code on its own PoolManager on Robinhood Chain, not the canonical deployment,
// so its pools are not part of the Uniswap v4 adapter and nothing is counted twice.
const POOL_MANAGER = '0x8b26FEfa276860592D45114Cb30B335DdDd87B56'
const STATE_VIEW = '0x840da6739baebfe1bd3a6dfb2f8544883828d463'
const FROM_BLOCK = 102269278

// BELL pool factories. Pools are read from their PoolCreated logs, never from a hand-typed pool list.
const FACTORIES = [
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

const poolCreated = 'event PoolCreated(address indexed hook, bytes32 indexed poolId, bytes32 configHash, address indexed creator, address recipient)'
const initialize = 'event Initialize(bytes32 indexed id, address indexed currency0, address indexed currency1, uint24 fee, int24 tickSpacing, address hooks, uint160 sqrtPriceX96, int24 tick)'

async function tvl(api) {
  const created = []
  for (const target of FACTORIES) created.push(...await getLogs2({ api, target, eventAbi: poolCreated, fromBlock: FROM_BLOCK }))
  const ids = new Set(created.map((log) => log.poolId.toLowerCase()))
  const initialized = await getLogs2({ api, target: POOL_MANAGER, eventAbi: initialize, fromBlock: FROM_BLOCK, extraKey: 'bell-init' })
  const pools = initialized
    .filter((log) => ids.has(log.id.toLowerCase()))
    .map((log) => ({ id: log.id, token0: log.currency0, token1: log.currency1, spacing: Number(log.tickSpacing) }))
  await addUniV4PoolReserves({ api, pools, stateView: STATE_VIEW })
}

module.exports = {
  methodology: 'Tokens held by the liquidity positions of every pool created by a BELL factory, rebuilt from tick data and the live price on the BELL PoolManager. Upstairs settlements hold no funds. Specialist bonds are not counted.',
  start: '2026-11-02',
  doublecounted: false,
  robinhood: { tvl },
}
