const { getLogs2 } = require('../helper/cache/getLogs')

// Quadra (https://quadracomputer.xyz): a token launchpad on Uniswap v4, on Base. A launch puts the coin's whole supply
// into one single-sided v4 position owned by the factory itself (no NFT, no locker contract), paired with ETH, a
// Coinbase tokenized stock or another enabled quote token. The factories have no code path that removes liquidity: the
// quote side grows as people buy the coin and shrinks only as they sell it back. Versions 1 and 2 no longer get launches
// from the app, but keep their positions.
const FACTORIES = [
  { address: '0xcDb2eC1c487fbcB6B4AF25cCD86aFf8120FaB8a5', fromBlock: 52066273, v1: true }, // ETH pairs only
  { address: '0xef1F427bB57e0ECd7BB8051cE8bC7AAb709a0c03', fromBlock: 52068913 },
  { address: '0x006Da367654a487bb277fe25ff54f0fE0f741377', fromBlock: 52929530 },
]
const STATE_VIEW = '0xa3c0c9b65bad0b08107aa264b0f3db444b867a71' // Uniswap v4 StateView on Base
const ZERO_SALT = '0x' + '0'.repeat(64)
const V1_MIN_TICK = -887200 // lowest usable tick at v1's spacing of 200

const abi = {
  launched: 'event Launched(address indexed token, address indexed creator, bytes32 indexed poolId, uint256 devBuyIn, uint256 devBuyTokens)',
  launches: 'function launches(address token) view returns ((address creator, address creatorRecipient, (address currency0, address currency1, uint24 fee, int24 tickSpacing, address hooks) key))',
  positions: 'function positions(address token) view returns ((int24 tickLower, int24 tickUpper))',
  startTick: 'int24:startTick',
  getSlot0: 'function getSlot0(bytes32 poolId) view returns (uint160 sqrtPriceX96, int24 tick, uint24 protocolFee, uint24 lpFee)',
  getPositionInfo: 'function getPositionInfo(bytes32 poolId, address owner, int24 tickLower, int24 tickUpper, bytes32 salt) view returns (uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128)',
}

async function getLaunches(api, { address, fromBlock, v1 }) {
  const logs = await getLogs2({ api, target: address, fromBlock, eventAbi: abi.launched })
  const tokens = logs.map((l) => l.token)
  const records = await api.multiCall({ abi: abi.launches, target: address, calls: tokens })
  const ranges = v1
    ? Array(tokens.length).fill({ tickLower: V1_MIN_TICK, tickUpper: await api.call({ abi: abi.startTick, target: address }) })
    : await api.multiCall({ abi: abi.positions, target: address, calls: tokens })
  return logs.map((l, i) => ({
    owner: address, token: l.token.toLowerCase(), poolId: l.poolId, ...records[i].key,
    tickLower: Number(ranges[i].tickLower), tickUpper: Number(ranges[i].tickUpper),
  }))
}

const Q96 = 2 ** 96
const sqrtAt = (tick) => 1.0001 ** (tick / 2)

async function tvl(api) {
  const block = await api.getBlock()
  const launches = []
  for (const factory of FACTORIES)
    if (factory.fromBlock <= block) launches.push(...await getLaunches(api, factory))

  const [slot0s, positions] = await Promise.all([
    api.multiCall({ abi: abi.getSlot0, target: STATE_VIEW, calls: launches.map((l) => l.poolId) }),
    api.multiCall({ abi: abi.getPositionInfo, target: STATE_VIEW, calls: launches.map((l) => ({ params: [l.poolId, l.owner, l.tickLower, l.tickUpper, ZERO_SALT] })) }),
  ])

  // Only the quote side is counted, and never a quote that was itself launched here
  const launchedHere = new Set(launches.map((l) => l.token))
  launches.forEach((l, i) => {
    const liquidity = Number(positions[i].liquidity)
    const lower = sqrtAt(l.tickLower), upper = sqrtAt(l.tickUpper)
    const price = Math.min(Math.max(Number(slot0s[i].sqrtPriceX96) / Q96, lower), upper)
    const quoteIs0 = l.currency1.toLowerCase() === l.token
    const quote = quoteIs0 ? l.currency0 : l.currency1
    if (launchedHere.has(quote.toLowerCase())) return
    api.add(quote, quoteIs0 ? liquidity * (upper - price) / (price * upper) : liquidity * (price - lower))
  })
}

module.exports = {
  methodology: 'TVL is the quote side (ETH, Coinbase tokenized stocks and other enabled quote tokens) of the Uniswap v4 positions the Quadra launch factories own: what buyers have paid into each launch, less what sellers have taken out. The factories have no function that removes liquidity. Launches come from the Launched events, each position\'s liquidity and price from Uniswap v4 StateView. Launched coins are not counted on either side, and neither are uncollected fees or the protocol\'s own buyback liquidity.',
  // the positions sit in the Uniswap v4 PoolManager, which the uniswap-v4 listing also covers
  doublecounted: true,
  start: '2026-10-02',
  base: { tvl },
}
