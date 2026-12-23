const FACTORY = '0xDd6983178FC6CeA6FC2149D848b9eC32a6bD8ba3'
const LENS = '0x2D5dB4C6D500a521fE998fAF69626c6BEF6C326C'

const abi = {
  launchCount: 'uint256:launchCount',
  tokenAt: 'function tokenAt(uint256 index) view returns (address)',
  launchState: 'function launchState(address token) view returns ((address token, string name, string symbol, address creator, address feeRecipient, address quote, bytes32 poolId, bool tokenIsCurrency0, int24 openingTick, uint40 launchTime, uint16 hookFeeBps, uint16 protocolShareBps, uint16 creatorTaxBps, uint16 snipeStartBps, uint16 snipeSeconds, uint16 snipeBps, uint160 sqrtPriceX96, int24 tick, uint128 liquidity, uint256 price, uint256 marketCap, uint256 openingMarketCap, uint256 tokensInPool, uint256 quoteInPool) s)',
}

// Every launch is a Uniswap v4 pool whose single liquidity position is owned by the factory and
// can never be withdrawn. The funds sit in the shared PoolManager, so they are read per pool.
// Only the pair asset side (ETH or an approved ERC-20) is counted, never the launched token.
async function tvl(api) {
  const tokens = await api.fetchList({ lengthAbi: abi.launchCount, itemAbi: abi.tokenAt, target: FACTORY })
  const states = await api.multiCall({ abi: abi.launchState, calls: tokens, target: LENS })
  states.forEach(({ quote, quoteInPool }) => api.add(quote, quoteInPool))
}

module.exports = {
  doublecounted: true,
  methodology: 'Pair asset (ETH or an approved ERC-20) held in the Uniswap v4 pools of tokens launched on Motif. The launched tokens themselves are not counted.',
  start: '2026-12-22',
  ink: { tvl },
}
