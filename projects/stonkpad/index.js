const { getLogs2 } = require('../helper/cache/getLogs')
const { addUniV4PoolReserves } = require('../helper/uniswapV4')

// StonkPad (https://stonkpad.ink): token launchpad on Ink. Every launched token trades in its own Uniswap v4 pool
// (fee 0, tick spacing 200) behind the StonkPadHook. The hook opens pools only for the StonkPadFactory, which emits
// Launched for each one, so every pool in the factory's Launched logs is a StonkPad pool and no pool is hardcoded.
// There is no bonding curve: the factory puts the token's whole supply in the pool as one single-sided position owned by
// the hook, and part of each token's tax is added over time as full-range liquidity. The hook has no function that
// removes liquidity. The tokens sit in the shared Uniswap v4 PoolManager, which uniswap-v4 also counts.
// Contracts, ABIs, events and test transactions: https://stonkpad.ink/integrations
const FACTORY = '0xEC8EC4D2CBa65f8f4f3A21bE616c1ca4978d640f' // StonkPadFactory
const FROM_BLOCK = 64282410 // the factory's deployment block (2026-12-20)
const STATE_VIEW = '0x76Fd297e2D437cd7f76d50F01AfE6160f86e9990' // Uniswap v4 StateView on Ink
const STONKPAD = '0x3bBB2ab796a263E75090aB22509340f740dC3f7a' // $STONKPAD, StonkPad's own token, launched on StonkPad
const TICK_SPACING = 200 // StonkPadFactory.TICK_SPACING, the same for every launch

const launchedAbi = 'event Launched(address indexed token, address indexed creator, bytes32 indexed poolId, address quote, uint256 quoteUsdPrice, int24 openingTick, (uint16 buyBps, uint16 sellBps, uint16 creatorBps, uint16 burnBps, uint16 dividendBps, uint16 liquidityBps, uint16 platformBps) tax, address dividends, bool genesis, uint256 devTokens, uint256 vestingId)'

// every StonkPad pool, from the factory's own Launched logs
async function getPools(api) {
  const logs = await getLogs2({ api, target: FACTORY, eventAbi: launchedAbi, fromBlock: FROM_BLOCK })
  return logs.map((log) => {
    const token = log.token.toLowerCase()
    const quote = log.quote.toLowerCase()
    // v4 orders a pool's currencies by address; native ETH (0x0) is always currency0
    const [token0, token1] = BigInt(quote) < BigInt(token) ? [quote, token] : [token, quote]
    return { id: log.poolId, token, quote, token0, token1, spacing: TICK_SPACING }
  })
}

const isStonkpadPair = (pool) => pool.quote === STONKPAD.toLowerCase()

// Only the pair side is counted. The other side is the launched token's own supply, placed by the factory
// as a locked single-sided position: it is not deposited value.
async function addPairSide(api, pools) {
  await addUniV4PoolReserves({ api, pools, stateView: STATE_VIEW })
  new Set(pools.map((pool) => pool.token)).forEach((token) => api.removeTokenBalance(token))
}

async function tvl(api) {
  await addPairSide(api, (await getPools(api)).filter((pool) => !isStonkpadPair(pool)))
}

// $STONKPAD used as the pair asset of other launches
async function staking(api) {
  await addPairSide(api, (await getPools(api)).filter(isStonkpadPair))
}

module.exports = {
  doublecounted: true, // the pools live in the Uniswap v4 PoolManager, which the uniswap-v4 adapter counts too
  methodology: 'TVL is the pair asset (ETH, stablecoins, tokenized stocks and other tokens) in StonkPad pools, the Uniswap v4 pools of tokens launched on StonkPad (found from the StonkPadFactory\'s Launched events; reserves rebuilt on chain from tick liquidity and the current price via StateView). The launched tokens\' own supply, placed in the pool as a locked single-sided position, and fees held by the hook until they are claimed or processed are not counted. Staking is $STONKPAD (StonkPad\'s own token) used as the pair asset in launch pools. The pools sit in the Uniswap v4 PoolManager, so the TVL is double counted with Uniswap v4.',
  start: '2026-12-20',
  ink: { tvl, staking },
}
