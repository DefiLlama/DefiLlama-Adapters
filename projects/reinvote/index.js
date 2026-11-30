const { sumTokensExport, nullAddress } = require('../helper/unwrapLPs')

// All pooled ETH sits in the AllocationPool contract on Arbitrum One.
const ALLOCATION_POOL = '0x92eD7756Ce4eF5171f1e6FEC32CE548e432787D8'

module.exports = {
  methodology: 'TVL is the ETH held in the Reinvote AllocationPool contract: shares bought in open rounds plus prizes not yet claimed.',
  start: 1793923200, // 2026-11-06, mainnet deployment
  arbitrum: {
    tvl: sumTokensExport({ owner: ALLOCATION_POOL, tokens: [nullAddress] }),
  },
}
