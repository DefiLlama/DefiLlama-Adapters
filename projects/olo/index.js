// Open Limit Order (OLO): a fully on-chain limit order book, one OloBook contract per chain.
// Core contracts: https://github.com/limitorder-org/v1-core
// Addresses: https://docs.limitorder.org (Supported networks)
//
// Every token the protocol holds sits in the OloBook contract: makers' escrowed orders, traders' book accounts
// (Broker clones and Flip to Make strategies keep their funds there too), fills not yet claimed, and the fee pot.
// Listing a market is permissionless, so the tokens are read from the book's own token registry (ids 1..tokenCount(),
// registered by market listings) rather than from a fixed list.

// The same address on every chain (deployed 2026-12-07)
const BOOK = '0xBF6fF6396D192a8e34F986203E745A95CF34b780'
const NULL = '0x0000000000000000000000000000000000000000'

const abi = {
  tokenCount: 'function tokenCount() view returns (uint256)',
  tokenAddr: 'function tokenAddr(uint256 id) view returns (address)',
  // owner address(0)'s account of a token is the protocol's fee pot
  balanceOf: 'function balanceOf(uint256 id, address owner) view returns (uint256)',
}

// Also deployed on Base (same address), left out while it has no activity
const chains = ['ethereum', 'bsc', 'robinhood']

async function tvl(api) {
  const count = Number(await api.call({ target: BOOK, abi: abi.tokenCount }))
  const ids = Array.from({ length: count }, (_, i) => i + 1)
  const tokens = await api.multiCall({ target: BOOK, abi: abi.tokenAddr, calls: ids })
  // Anyone can list a market, so the registry can hold a token whose balanceOf reverts: skip such a token
  // rather than fail the chain
  const held = await api.multiCall({ abi: 'erc20:balanceOf', calls: tokens.map((token) => ({ target: token, params: [BOOK] })), permitFailure: true })
  // The fee pot (owner address(0)'s book account) is the protocol's uncollected revenue, not user funds: leave it out
  const pots = await api.multiCall({ target: BOOK, abi: abi.balanceOf, calls: ids.map((id) => ({ params: [id, NULL] })) })
  tokens.forEach((token, i) => {
    if (held[i] == null) return
    api.add(token, (BigInt(held[i]) - BigInt(pots[i])).toString())
  })
}

module.exports = {
  start: '2026-12-07',
  methodology:
    "TVL is the tokens held by the OloBook contract on each chain: makers' resting orders, traders' deposited book balances and unclaimed fills, for every token registered by a market listing. The protocol's uncollected fee pot is excluded.",
}

chains.forEach((chain) => {
  module.exports[chain] = { tvl }
})
