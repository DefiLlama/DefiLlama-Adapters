// Open Limit Order (OLO): a fully on-chain limit order book, one OloBook contract per chain.
// Core contracts: https://github.com/limitorder-org/v1-core
// Addresses: https://docs.limitorder.org (Supported networks)
//
// Every token the protocol holds sits in the OloBook contract: makers' escrowed orders, traders' book accounts
// (Broker clones and Flip to Make strategies keep their funds there too), and fills not yet claimed.
// Listing a market is permissionless, so the tokens are read from the book's own token registry (ids 1..tokenCount(),
// registered by market listings) rather than from a fixed list.

// The same address on every chain (deployed 2026-12-07)
const BOOK = '0xBF6fF6396D192a8e34F986203E745A95CF34b780'

// Also deployed on Base (same address), left out while it has no activity
const chains = ['ethereum', 'bsc', 'robinhood']

async function tvl(api) {
  const tokens = await api.fetchList({
    lengthAbi: 'tokenCount',
    itemAbi: 'function tokenAddr(uint256) view returns (address)',
    target: BOOK,
    startFromOne: true,
  })
  return api.sumTokens({ owner: BOOK, tokens, permitFailure: true })
}

module.exports = {
  start: '2026-12-08',
  methodology:
    "TVL is the tokens held by the OloBook contract on each chain: makers' resting orders, traders' deposited book balances and unclaimed fills, for every token registered by a market listing.",
}

chains.forEach((chain) => {
  module.exports[chain] = { tvl }
})
