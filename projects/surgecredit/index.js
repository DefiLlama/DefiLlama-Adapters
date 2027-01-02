const { sumTokens } = require('../helper/chain/bitcoin')
const { cachedGraphQuery } = require('../helper/cache')

const LIQUIDITY_POOL = '0xEE755F1BbcbF6e3260469D0f473522d71d3bdDda'
const PROJECTED_RATE_ABI = 'function getProjectedBorrowExchangeRate(uint256) view returns (uint256)'
const MARKETS_ABI = 'function markets(uint256) view returns (address provider, address token, bool active, uint256 totalSupplyShares, uint256 totalSupplyAssets, uint256 totalPhysicalSupply, uint256 totalBorrowShares, uint256 totalBorrowAssets, uint256 totalPhysicalBorrow, uint256 supplyExchangeRate, uint256 borrowExchangeRate, uint256 protocolEarnings, uint256 protocolEarningsAvailable, uint256 originationFeeBps, uint256 reserveRateBps, uint256 maxLtvBps, uint256 liquidationThresholdBps, uint256 lastAccrueTime, uint256 protocolSupplyShares)'

// Each loan's collateral sits in its own Taproot vault (Loan.btcVaultAddress from the Surge indexer).
// fetchById paginates by an `id` cursor (id_gt $lastId), so the query must expose and order by `id`.
const INDEXER = 'https://indexer.surge.build/v1/graphql'
const VAULTS_QUERY = `query ($lastId: String!) {
  Loan(
    where: { chainId: { _eq: 8453 }, id: { _gt: $lastId } }
    order_by: { id: asc }
    limit: 1000
  ) { id btcVaultAddress }
}`

async function bitcoinTvl(api) {
  const loans = await cachedGraphQuery('surgecredit/btc-vaults', INDEXER, VAULTS_QUERY, { fetchById: true })
  const owners = [...new Set(loans.map(l => l.btcVaultAddress).filter(Boolean))]
  return sumTokens({ owners, timestamp: api.timestamp })
}

// Borrowed: outstanding USDC debt including interest accrued up to now, summed over every LiquidityPool market.
// totalBorrowAssets only moves on a market action, so debt is borrow shares x the projected borrow exchange rate (1e18).
async function baseBorrowed(api) {
  const markets = await api.fetchList({ lengthAbi: 'uint256:marketCount', itemAbi: MARKETS_ABI, target: LIQUIDITY_POOL })
  const rates = await api.multiCall({ target: LIQUIDITY_POOL, abi: PROJECTED_RATE_ABI, calls: markets.map((_, i) => i) })
  markets.forEach((m, i) => api.add(m.token, (BigInt(m.totalBorrowShares) * BigInt(rates[i])) / 10n ** 18n))
}

module.exports = {
  methodology: 'TVL is the native BTC pledged as collateral, held in a dedicated non-custodial Taproot vault per credit line and summed directly from the vault addresses on Bitcoin L1. Each vault address is derived deterministically from the borrower on-chain pubkey and served by the Surge indexer (Loan.btcVaultAddress). Borrowed is the USDC drawn on credit lines and not yet repaid, including accrued interest: borrow shares times the projected borrow exchange rate, summed across all LiquidityPool markets on Base. USDC supplied by lenders but not drawn is not counted in TVL.',
  timetravel: false,
  bitcoin: { tvl: bitcoinTvl },
  base: { borrowed: baseBorrowed },
}
