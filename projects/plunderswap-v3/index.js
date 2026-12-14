const { getConfig } = require('../helper/cache')

// ZRC-2 proxy tokens whose balanceOf reverts on chain. On Zilliqa a reverting precompile call aborts the whole
// multicall, so a single one of these in a batch turns every balance in it into null (the TVL read as $0 because of it).
const BROKEN_TOKENS = [
  '0xe64ca52ef34fdd7e20c0c7fb2e392cc9b4f6d049', // SEED
  '0x03a79429acc808e4261a68b0117acd43cb0fdbfa', // gZIL
]

const balanceOf = (api, calls, options = {}) => api.multiCall({ abi: 'erc20:balanceOf', calls: calls.map(([token, pool]) => ({ target: token, params: [pool] })), permitFailure: true, ...options })

async function tvl(api) {
  // the file is gone from static.plunderswap.com (404), getConfig serves the last copy it cached
  const data = await getConfig('plunderswap', 'https://static.plunderswap.com/PlunderswapPoolPrices.json')
  const pools = data.filter(pair => pair.version === 'V3').map(pair => pair.address)
  const token0s = await api.multiCall({ abi: 'address:token0', calls: pools, permitFailure: true })
  const token1s = await api.multiCall({ abi: 'address:token1', calls: pools, permitFailure: true })

  const broken = new Set(BROKEN_TOKENS)
  let pairs = [] // [token, pool]
  pools.forEach((pool, i) => {
    for (const token of [token0s[i], token1s[i]])
      if (token && !broken.has(token.toLowerCase())) pairs.push([token, pool])
  })

  let balances = await balanceOf(api, pairs)
  if (balances.some(b => b == null)) {
    // another token started reverting: find it with one call per token, then read the rest in a batch again
    const tokens = [...new Set(pairs.map(([token]) => token.toLowerCase()))]
    const probes = await balanceOf(api, tokens.map(token => [token, pools[0]]), { chunkSize: 1 })
    const reverting = tokens.filter((_, i) => probes[i] == null)
    if (reverting.length === tokens.length) throw new Error('plunderswap-v3: every balanceOf call failed')
    reverting.forEach(token => broken.add(token))
    pairs = pairs.filter(([token]) => !broken.has(token.toLowerCase()))
    balances = await balanceOf(api, pairs)
  }

  pairs.forEach(([token], i) => {
    if (balances[i] != null) api.add(token, balances[i])
  })
}

module.exports = {
  zilliqa: { tvl }
}
