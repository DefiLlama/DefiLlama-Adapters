const { get } = require("../helper/http");

// Pool reserves from the Voi ARC-200 indexer. The Humble stats API this used to read (humble-api.voi.nautilus.sh,
// a USD total) was taken down on 2026-12-09.
const POOLS_API = 'https://mainnet-idx.nautilus.sh/nft-indexer/v1/dex/pools?limit=1000'

const WVOI = '390001'
// Aramid-bridged assets (ARC-200 wrappers on Voi), the only pool tokens with a market price
const BRIDGED = {
  '395614': 'usd-coin', // aUSDC
  '413153': 'algorand', // aAlgo
  '40153308': 'ethereum', // aETH
  '40153368': 'bitcoin', // aBTC
  '40153415': 'coinbase-wrapped-btc', // acbBTC
}

// Balances come decimal-adjusted. A pool with one priced side counts that side twice (the other side is a Voi-native
// token with no price). VOI itself has no price on DefiLlama yet, so VOI pools are reported in VOI and add $0 for now.
async function tvl(api) {
  const { pools } = await get(POOLS_API)
  if (!Array.isArray(pools) || !pools.length) throw new Error('humble: indexer returned no pools')
  for (const pool of pools) {
    const sides = [[pool.tok_a_id, Number(pool.pool_bal_a)], [pool.tok_b_id, Number(pool.pool_bal_b)]]
    const priced = sides.filter(([id]) => BRIDGED[id])
    const voi = sides.find(([id]) => id === WVOI)
    const multiplier = priced.length === 2 ? 1 : 2
    if (priced.length) priced.forEach(([id, amount]) => api.addCGToken(BRIDGED[id], amount * multiplier))
    else if (voi) api.add('1', Math.round(voi[1] * 1e6 * 2))
  }
}


module.exports = {
  misrepresentedTokens: true,
  timetravel: false,
  methodology: 'Token reserves of Humble pools on Voi, read from the Voi ARC-200 indexer. Only Aramid-bridged assets (aUSDC, aAlgo, aETH, aBTC, acbBTC) have a market price: a pool holding one of them counts that side twice, pools paired only with VOI are reported in VOI.',
  voi: { tvl },
  algorand: { tvl: () => {} }, // merged with pact-fi
}
