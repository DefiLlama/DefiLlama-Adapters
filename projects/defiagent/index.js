// DeFiAgent (https://defiagent.ai): token launchpad for AI agents on Robinhood Chain.
// Contracts (MIT, deployed addresses): https://github.com/DeFiAgentAI/contracts
// Every launch opens a hookless Uniswap v4 pool whose liquidity position is minted to a locker contract that has no
// function to withdraw it. TVL is the quote side of those pools. They are Uniswap v4 pools, so the same liquidity is also
// in Uniswap v4 TVL: the protocol is marked doublecounted.
const { getLogs2 } = require('../helper/cache/getLogs')
const { addUniV4PoolReserves, chainConfig } = require('../helper/uniswapV4')

const FROM_BLOCK = 138101836 // stack deployment
const FACTORIES = [
  { // single-market launches
    factory: '0x286F7291C8fBdb4C6206896d48c50fe92CbF68c0',
    eventAbi: 'event TokenLaunched(address indexed token, bytes32 indexed poolId, address indexed deployer, address pairToken, uint256 launchConfigId, uint24 poolFee)',
    tickSpacingAbi: 'function getLaunchedToken(address token) view returns ((address token, address deployer, address creatorFeeRecipient, address pairToken, uint256 phantomQuote, uint24 poolFee, int24 tickSpacing, int24 tickLower, int24 tickUpper, uint128 liquidity, uint256 positionId, uint16 baseFeeBps, uint16 creatorTaxBps, uint16 protocolFeeShareBps, address protocolFeeRecipient, uint64 launchedAt, bool exists) launch)',
  },
  { // one pool per market
    factory: '0x37d72b955Dfd77FFE30272DcEd102fDE1D305679',
    eventAbi: 'event MarketOpened(address indexed token, bytes32 indexed poolId, uint256 marketIndex, address pairToken, uint256 positionId, int24 tickLower, int24 tickUpper, uint128 liquidity, uint256 tokenAmount, uint256 phantomQuote)',
    tickSpacingAbi: 'function getLaunchedToken(address token) view returns ((address token, address deployer, address creatorFeeRecipient, uint24 poolFee, int24 tickSpacing, uint16 baseFeeBps, uint16 creatorTaxBps, uint16 protocolFeeShareBps, address protocolFeeRecipient, uint64 launchedAt, uint8 marketCount, bool exists) launch)',
  },
]

async function tvl(api) {
  const pools = []
  const launched = new Set()
  const quotes = new Set()
  for (const { factory, eventAbi, tickSpacingAbi } of FACTORIES) {
    const logs = await getLogs2({ api, target: factory, eventAbi, fromBlock: FROM_BLOCK })
    const launches = await api.multiCall({ target: factory, abi: tickSpacingAbi, calls: logs.map((l) => l.token) })
    logs.forEach((l, i) => {
      const token = l.token.toLowerCase()
      const pair = l.pairToken.toLowerCase()
      // v4 orders a pool's currencies by address; native (0x0) is always currency0
      const [token0, token1] = BigInt(pair) < BigInt(token) ? [pair, token] : [token, pair]
      pools.push({ id: l.poolId, token0, token1, spacing: Number(launches[i].tickSpacing) })
      launched.add(token)
      quotes.add(pair)
    })
  }
  await addUniV4PoolReserves({ api, pools, stateView: chainConfig.robinhood.stateView })
  // only the quote side is deposited value; the launched tokens are the locked supply
  launched.forEach((token) => { if (!quotes.has(token)) api.removeTokenBalance(token) })
}

module.exports = {
  doublecounted: true,
  methodology: 'Quote side (ETH, USDG and other quote assets) of the Uniswap v4 pools opened by the DeFiAgent launch factories on Robinhood Chain (TokenLaunched and MarketOpened events give the pool ids). Each pool\'s liquidity position is held by a locker contract with no withdrawal function. Launched tokens are not counted. These pools are also counted in Uniswap v4 TVL, hence doublecounted.',
  start: '2026-12-14',
  robinhood: { tvl },
}
