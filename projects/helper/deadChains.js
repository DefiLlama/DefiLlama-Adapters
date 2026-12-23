const sdk = require('@defillama/sdk')

module.exports =  [
  'echelon',
  'milkomeda',
  'milkomeda_a1',
  'dexit',
  'clv',
  'fusion',
  'kardia',
  'winr',
  'plume',
  'inevm',
  'hoo',
  'rari',
  'nova',
  'csc', // CoinEx Smart Chain shut down 2026-09-29: https://www.coinex.org/?lang=en_US
  'shimmer_evm', // ShimmerEVM stopped block production 2026-09-30: https://shimmer.network/
  'sophon', // mainnet closed 2026-11-30, rpc.sophon.xyz no longer resolves: https://cointelegraph.com/news/sophon-sets-nov-25-withdrawal-deadline-ahead-of-mainnet-shutdown
  'zeta', // L1 shut down for the ZETA move to Solana, last block 20755000 at 2026-12-10 04:57 UTC: https://x.com/ZetaChain/status/2118018948813959485
  ...sdk.chainUtils.getDeadChains()
]