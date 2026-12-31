const { callSoroban } = require('../helper/chain/stellar')
const { getCache, setCache } = require('../helper/cache')

// Soroswap AMM (uni-v2 style) on Soroban. Pools are enumerated on-chain from
// the SoroswapFactory (all_pairs_length + all_pairs), then each pair's
// token_0/token_1/get_reserves are read directly:
// https://github.com/soroswap/core (public/mainnet.contracts.json)
const FACTORY = 'CA4HEQTL2WPEUYKYKCDOHCDNIV4QHNJ7EL4J4NQ6VADP7SYHVRYZ7AW2'

// The factory's pair list is append-only and a pair's tokens never change, so both are cached:
// a run only reads the pairs created since the last one plus get_reserves for every pair
// (one simulateTransaction each instead of four), which keeps it under the public Soroban RPC limits.
const CACHE_FOLDER = 'soroswap'
const CACHE_KEY = 'stellar-pairs'

async function getPairs() {
  const cache = await getCache(CACHE_FOLDER, CACHE_KEY)
  const pairs = Array.isArray(cache.pairs) ? cache.pairs : []
  const pairCount = Number(await callSoroban(FACTORY, 'all_pairs_length'))

  const known = pairs.length
  try {
    for (let i = known; i < pairCount; i++) {
      const pair = await callSoroban(FACTORY, 'all_pairs', [i])
      const token0 = await callSoroban(pair, 'token_0')
      const token1 = await callSoroban(pair, 'token_1')
      pairs.push({ pair, token0, token1 })
    }
  } finally {
    // keep what was read even when the RPC gives up half way, the next run continues from there
    if (pairs.length > known) await setCache(CACHE_FOLDER, CACHE_KEY, { pairs })
  }
  return pairs
}

async function tvl(api) {
  const pairs = await getPairs()
  for (const { pair, token0, token1 } of pairs) {
    const reserves = await callSoroban(pair, 'get_reserves')
    api.add(token0, reserves[0].toString())
    api.add(token1, reserves[1].toString())
  }
}

module.exports = {
  timetravel: false,
  isHeavyProtocol: true,
  methodology:
    'Counts liquidity locked in all Soroswap pools, read on-chain: pools are enumerated from the SoroswapFactory contract and each pair\'s reserves are fetched via get_reserves.',
  stellar: { tvl },
}
