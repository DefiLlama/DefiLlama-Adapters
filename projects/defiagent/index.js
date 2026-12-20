// DeFiAgent (https://defiagent.ai): token launchpad for AI agents on Robinhood Chain.
// Contracts (MIT, deployed addresses): https://github.com/DeFiAgentAI/contracts
// Every launch opens a hookless Uniswap v4 pool whose liquidity position is minted to a locker contract that has no
// function to withdraw it. TVL is the reserves of those pools. They are Uniswap v4 pools, so the same liquidity is also
// in Uniswap v4 TVL: the protocol is marked doublecounted.
const { ethers } = require('ethers')
const { getLogs2 } = require('../helper/cache/getLogs')
const { addUniV4PoolReserves, chainConfig } = require('../helper/uniswapV4')

const LAUNCH_FACTORY = '0x286F7291C8fBdb4C6206896d48c50fe92CbF68c0' // single-market launches
const MULTI_LAUNCH_FACTORY = '0x37d72b955Dfd77FFE30272DcEd102fDE1D305679' // one pool per market
const FROM_BLOCK = 138101836 // stack deployment

const tokenLaunchedAbi = 'event TokenLaunched(address indexed token, bytes32 indexed poolId, address indexed deployer, address pairToken, uint256 launchConfigId, uint24 poolFee)'
const marketOpenedAbi = 'event MarketOpened(address indexed token, bytes32 indexed poolId, uint256 marketIndex, address pairToken, uint256 positionId, int24 tickLower, int24 tickUpper, uint128 liquidity, uint256 tokenAmount, uint256 phantomQuote)'
const initializeAbi = 'event Initialize(bytes32 indexed id, address indexed currency0, address indexed currency1, uint24 fee, int24 tickSpacing, address hooks, uint160 sqrtPriceX96, int24 tick)'

async function tvl(api) {
  const { poolManager, stateView } = chainConfig.robinhood
  const [single, multi] = await Promise.all([
    getLogs2({ api, target: LAUNCH_FACTORY, eventAbi: tokenLaunchedAbi, fromBlock: FROM_BLOCK }),
    getLogs2({ api, target: MULTI_LAUNCH_FACTORY, eventAbi: marketOpenedAbi, fromBlock: FROM_BLOCK }),
  ])
  const ids = new Set([...single, ...multi].map((l) => l.poolId.toLowerCase()))
  if (!ids.size) return
  // the PoolManager logs every v4 pool on the chain, so fetch only the Initialize log of each of our pool ids
  const initTopic = ethers.id('Initialize(bytes32,address,address,uint24,int24,address,uint160,int24)')
  const inits = (await Promise.all([...ids].map((id) => getLogs2({
    api, target: poolManager, eventAbi: initializeAbi, topics: [initTopic, id], fromBlock: FROM_BLOCK, extraKey: `defiagent-${id}`,
  })))).flat()
  const pools = inits
    .filter((l) => ids.has(l.id.toLowerCase()))
    .map((l) => ({ id: l.id, token0: l.currency0, token1: l.currency1, spacing: Number(l.tickSpacing) }))
  await addUniV4PoolReserves({ api, pools, stateView })
}

module.exports = {
  doublecounted: true,
  methodology: 'Reserves of the Uniswap v4 pools opened by the DeFiAgent launch factories on Robinhood Chain (TokenLaunched and MarketOpened events give the pool ids). Each pool\'s liquidity position is held by a locker contract with no withdrawal function. Launched tokens without a price are not counted, so TVL is mostly the quote side (ETH, USDG and other quote assets). These pools are also counted in Uniswap v4 TVL, hence doublecounted.',
  start: '2026-12-14',
  robinhood: { tvl },
}
