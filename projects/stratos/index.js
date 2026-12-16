const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokens2 } = require('../helper/unwrapLPs')

// Stratos power perps on Robinhood Chain. All user margin and all pool (LP) money sit in one
// contract, the clearinghouse, as USDG. Deposit inboxes hold USDG only between a user's
// transfer and its credit.
const CLEARINGHOUSE = '0xa03F9BC9Dc818d80470cD7683E7E83fA05D2B3Ae'
// The team's market-making vault keeps its idle USDG in its own contract.
const MM_VAULT = '0xb4759fd60df5d49f04a64a580129d7e0d17a5009'
const DEPOSIT_INBOXES = '0xb6c43CD1AD4750F4427dc82eF35a14Ef4E32eF13'
// Ledger before the 2026-12-13 cutover (block 136219050); kept until it is empty.
const OLD_CLEARINGHOUSE = '0x36ed60Df0D038fbE54De9aFaaB29C91CA3a9c9Ab'

async function tvl(api) {
  return sumTokens2({
    api,
    owners: [CLEARINGHOUSE, MM_VAULT, DEPOSIT_INBOXES, OLD_CLEARINGHOUSE],
    tokens: [ADDRESSES.robinhood.USDG],
  })
}

module.exports = {
  methodology:
    'TVL is the USDG held by the Stratos clearinghouse on Robinhood Chain: traders\' margin plus the money in the per-coin pools and the community pool, plus the USDG held by the Stratos market-making vault. ' +
    'USDG the pools have sent to their hedge account on Lighter is not counted, because it is not held on Robinhood Chain.',
  start: '2026-11-25',
  robinhood: { tvl },
}
