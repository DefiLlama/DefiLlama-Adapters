const { addUniV4PoolReserves } = require('../helper/uniswapV4')

const LAUNCHPADS = [
  '0x76cF0d15AAB6776F18DF66BC2a620F3b0323691E',
  '0x706AbF73BfEd7F6ED59250A2b0496Af3f9f4215D',
]
const STATE_VIEW = '0x76Fd297e2D437cd7f76d50F01AfE6160f86e9990'

async function tvl(api) {
  const pools = []
  for (const launchpad of LAUNCHPADS) {
    const count = Number(await api.call({ target: launchpad, abi: 'uint256:launchCount' }))
    if (!count) continue
    const tokens = await api.multiCall({
      target: launchpad,
      abi: 'function tokenAt(uint256) view returns (address)',
      calls: Array.from({ length: count }, (_, i) => ({ params: [i] })),
    })
    const hook = await api.call({ target: launchpad, abi: 'address:hook' })
    const [reserves, quotes, liquidities, spacing] = await Promise.all([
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
      api.multiCall({
        target: hook,
        abi: 'function lockedLiquidity(address) view returns (uint128)',
        calls: tokens.map((token) => ({ params: [token] })),
      }),
      api.call({ target: hook, abi: 'function TICK_SPACING() view returns (int24)' }),
    ])
    reserves.forEach((reserve, i) => {
      if (BigInt(reserve) === 0n) return
      api.add(quotes[i], reserve)
    })

    const graduated = tokens
      .map((token, i) => ({ token, quote: quotes[i], liquidity: BigInt(liquidities[i]) }))
      .filter((p) => p.liquidity > 0n)
    if (!graduated.length) continue
    const poolIds = await api.multiCall({
      target: hook,
      abi: 'function poolId(address) view returns (bytes32)',
      calls: graduated.map((p) => ({ params: [p.token] })),
    })
    graduated.forEach((p, i) => {
      const [token0, token1] = BigInt(p.quote) < BigInt(p.token) ? [p.quote, p.token] : [p.token, p.quote]
      pools.push({ id: poolIds[i], token0, token1, spacing: Number(spacing) })
    })
  }
  await addUniV4PoolReserves({ api, pools, stateView: STATE_VIEW })
}

module.exports = {
  doublecounted: true,
  methodology: 'TVL is the quote asset held in live FadePad bonding curves on both launchpads, read from each curve reserve, plus both assets in the locked Uniswap v4 pools of graduated tokens. Graduated pools are discovered from each launchpad and their reserves are calculated from tick liquidity and current prices. Curve fees and platform fees are excluded. Graduated liquidity is also counted by Uniswap v4.',
  xlayer: { tvl },
}
