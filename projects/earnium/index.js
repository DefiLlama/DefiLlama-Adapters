const { function_view } = require("../helper/chain/aptos");
const { getStaticLookupCache } = require("../helper/cache");
const contractAddress = "0x12169b6e1bf75ab1a2b2d987d20f8dd4c191e5dbc2066cb7e9af40b1fa7fb659"

const view = (fn, args = []) => function_view({ functionStr: `${contractAddress}::${fn}`, type_arguments: [], args })

async function fetchOriginal(asset) {
  const original = await view('coin_wrapper::get_original', [asset])
  // the wrapper returns zero-padded accounts (0x000...1::aptos_coin::AptosCoin), pricing keys use the short form
  return original.replace(/^0x0+(?=[0-9a-f])/, '0x')
}

module.exports = {
  timetravel: false,
  methodology:
    "Counts the total liquidity in all pools on Earnium.",
  aptos: {
    tvl: async (api) => {
      const pools = await view('liquidity_pool::pools')
      // wrapped FA -> original coin type is a fixed mapping, so it is fetched once per asset and cached
      const originals = await getStaticLookupCache('earnium', api.chain)

      try {
        for (const { inner: pool } of pools) {
          // pool_metadata returns (token_a, token_b, reserve_a, reserve_b, ...) in one call,
          // replacing the separate pool_reserves + supported_inner_assets views
          const [tokenA, tokenB, reserveA, reserveB] = await view('liquidity_pool::pool_metadata', [pool])
          api.add(await originals.get(tokenA.inner, fetchOriginal), reserveA)
          api.add(await originals.get(tokenB.inner, fetchOriginal), reserveB)
        }
      } finally {
        await originals.save()
      }
    }
  }
}
