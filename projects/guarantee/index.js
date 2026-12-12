const STANDARD_ESCROW = '0xbca5fc8b4158d4e4e600c5e7cd211fda83e896a7'

function tvl(escrow) {
  return async (api) => {
    const [locked, token] = await Promise.all([
      api.call({ abi: 'uint256:locked', target: escrow }),
      api.call({ abi: 'address:token', target: escrow }),
    ])

    api.add(token, locked)
  }
}

module.exports = {
  methodology: "Counts the USDC principal currently locked in active escrow agreements via each escrow contract's locked() value. Claimable balances are excluded.",
  start: 1796601600, // 2026-12-07 UTC, after all recorded deployments
  ethereum: {
    tvl: tvl('0xcebcc3bffb69641a4b3062fb5e482cdde3bd1a85'),
  },
  optimism: { tvl: tvl(STANDARD_ESCROW) },
  polygon: { tvl: tvl(STANDARD_ESCROW) },
  monad: { tvl: tvl(STANDARD_ESCROW) },
  hyperliquid: { tvl: tvl(STANDARD_ESCROW) },
  base: { tvl: tvl(STANDARD_ESCROW) },
  arbitrum: { tvl: tvl(STANDARD_ESCROW) },
  avax: { tvl: tvl(STANDARD_ESCROW) },
  linea: { tvl: tvl(STANDARD_ESCROW) },
}
