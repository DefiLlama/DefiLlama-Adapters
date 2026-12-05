// SpaceSwap on Flare. Factory 0x04b5A9533aCE70f4Be7b8fc262659ecd3b3544d4
// (on-chain name SpaceSwapV2Factory, version 3). Pairs are diamond contracts:
// they expose getPool() and getReserves(), but token0()/token1() revert, so the
// standard getUniTVL / uniTvlExport helper cannot be used.
//
// The previous factory 0x4D2115038A12F92cE06A17B867d8b8F40c05e05a is
// withdraw-only. On 2026-12-05 its five pairs held only locked dust
// (about 1e-8 WFLR each), so it is omitted from TVL.

const FACTORY = '0x04b5A9533aCE70f4Be7b8fc262659ecd3b3544d4'

const abi = {
  allPairsLength: 'uint256:allPairsLength',
  allPairs: 'function allPairs(uint256) view returns (address)',
  getPool: 'function getPool() view returns (address token0, address token1, address lpToken)',
  getReserves: 'function getReserves() view returns (uint112 reserve0, uint112 reserve1, uint32 blockTimestampLast)',
}

async function tvl(api) {
  const length = await api.call({ target: FACTORY, abi: abi.allPairsLength })
  const pairs = await api.multiCall({
    target: FACTORY,
    abi: abi.allPairs,
    calls: Array.from({ length: Number(length) }, (_, i) => i),
  })
  const pools = await api.multiCall({ abi: abi.getPool, calls: pairs })
  const reserves = await api.multiCall({ abi: abi.getReserves, calls: pairs })

  for (let i = 0; i < pairs.length; i++) {
    const pool = pools[i]
    const res = reserves[i]
    const token0 = pool.token0 ?? pool[0]
    const token1 = pool.token1 ?? pool[1]
    const reserve0 = res.reserve0 ?? res[0]
    const reserve1 = res.reserve1 ?? res[1]
    api.add(token0, reserve0)
    api.add(token1, reserve1)
  }
}

module.exports = {
  methodology: 'TVL is the sum of getReserves() for every pair returned by the live SpaceSwap factory on Flare (0x04b5A9533aCE70f4Be7b8fc262659ecd3b3544d4). Pair token addresses come from getPool(), because the pairs do not implement Uniswap V2 token0()/token1(). Uncollected treasury fees sit in the pair balances but are excluded from getReserves(). The withdraw-only previous factory is not counted (dust only).',
  flare: { tvl },
}
