const LAUNCHPADS = [
  '0x76cF0d15AAB6776F18DF66BC2a620F3b0323691E',
  '0x706AbF73BfEd7F6ED59250A2b0496Af3f9f4215D',
]

async function tvl(api) {
  for (const launchpad of LAUNCHPADS) {
    const count = Number(await api.call({ target: launchpad, abi: 'uint256:launchCount' }))
    if (!count) continue
    const tokens = await api.multiCall({
      target: launchpad,
      abi: 'function tokenAt(uint256) view returns (address)',
      calls: Array.from({ length: count }, (_, i) => ({ params: [i] })),
    })
    const [reserves, quotes] = await Promise.all([
      api.multiCall({
        target: launchpad,
        abi: 'function reserveOf(address) view returns (uint256)',
        calls: tokens.map((token) => ({ params: [token] })),
      }),
      api.multiCall({
        target: launchpad,
        abi: 'function quoteOf(address) view returns (address)',
        calls: tokens.map((token) => ({ params: [token] })),
      }),
    ])
    reserves.forEach((reserve, i) => {
      if (BigInt(reserve) === 0n) return
      api.add(quotes[i], reserve)
    })
  }
}

module.exports = {
  methodology: 'TVL is the quote asset held in live FadePad bonding curves on both launchpads, read from each curve reserve. Curve fees and platform fees are excluded. Graduated liquidity is locked in Uniswap v4 and is not counted.',
  xlayer: { tvl },
}
