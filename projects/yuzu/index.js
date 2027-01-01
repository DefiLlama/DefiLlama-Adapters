const { function_view } = require("../helper/chain/aptos");
const { PromisePool } = require('@supercharge/promise-pool')

// Constants
const YUZU_CLMM_PACKAGE =
  "0x46566b4a16a1261ab400ab5b9067de84ba152b5eb4016b217187f2a2ca980c5a";
const GET_ALL_POOLS_FUNCTION = `${YUZU_CLMM_PACKAGE}::liquidity_pool::get_all_pools`;
const GET_POOL_VIEW_FUNCTION = `${YUZU_CLMM_PACKAGE}::liquidity_pool::get_pool_view`;

const getPoolIds = async chain => {
  const pools = await function_view({
    functionStr: GET_ALL_POOLS_FUNCTION,
    type_arguments: [],
    args: [],
    chain
  });

  return pools.map(pool => pool.inner);
};

const getPoolData = async (poolId, chain) => {
  return function_view({
    functionStr: GET_POOL_VIEW_FUNCTION,
    type_arguments: [],
    args: [poolId],
    chain
  });
};

module.exports = {
  timetravel: false,
  methodology: "Aggregates TVL in all pools in Yuzu CLMM.",
  move: {
    tvl: async api => {
      const poolIds = await getPoolIds(api.chain);

      const poolsData = await PromisePool
        .withConcurrency(10)
        .for(poolIds)
        .process(id => getPoolData(id, api.chain))
      if (poolsData.errors && poolsData.errors.length) throw poolsData.errors[0]

      // Add token reserves to TVL
      poolsData.results.forEach(pool => {
        api.add(pool.token_0, pool.token_0_reserve);
        api.add(pool.token_1, pool.token_1_reserve);
      });
    }
  }
};
