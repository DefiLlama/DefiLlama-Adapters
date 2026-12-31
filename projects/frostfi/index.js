const sui = require('../helper/chain/sui')

// The clmm_pool package as first published: object types keep that id across upgrades.
const CLMM_PACKAGE = '0x912756b2f0799eb5a2a403d2966693d0ed39845a312444e11813ab197a380e05'
const POOL_TYPE = `${CLMM_PACKAGE}::pool::Pool`

async function tvl(api) {
  const pools = await sui.getObjectsByType(POOL_TYPE)
  for (const pool of pools) {
    const [coinA, coinB] = sui.parseStructTag(pool.type).typeParams
    api.add(coinA, pool.fields.coin_a)
    api.add(coinB, pool.fields.coin_b)
  }
}

module.exports = {
  timetravel: false,
  methodology: 'Coins held by every FrostFi concentrated-liquidity pool, read from the pool objects on Sui.',
  sui: { tvl },
}
