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
  'lac', // // all public RPCs down (503 / NXDOMAIN / thirdweb -32603), website 525, explorer stopped at block 23472941 (2026-09-01)
  'xsat', // exSat EVM closed & bridge paused, last block 70007340 at 2026-12-28 14:23 UTC, all RPCs 504/522: https://exsat.network
  'tac', // chain halted at block 30689463 (2026-12-21 11:21 UTC); explorer still reports block 30689463 and all RPCs are down: https://explorer.tac.build
  ...sdk.chainUtils.getDeadChains()
]