const { chains: { sui } } = require('@defillama/sdk')
const { parseStructTag } = require('../helper/chain/sui')
const { sui: { SUI } } = require('../helper/coreAssets.json')

// Original package IDs identify these Move object types across upgrades.
const LAUNCH = '0x9c2cef371c0e80648136f7ae65378ac9476e3fdb860538d00290e6e4f975b192::launch::Launch'
const PRESALE = '0x1f44a8e9fab4380228fe9c1bcc27d99b7f6ea76a8e18b5c178ca18cd46fb33c4::blast_presale::Presale'
const TEST_QUOTE = '0x963331df9a26c8674c33eb97655fe44807d5ff1aa4092bcbe2bdbe044b17b03d::test_sui::TEST_SUI'

/** Use DefiLlama's short native SUI key; keep other package IDs canonical. */
function getQuoteType(type) {
  const [, quote] = parseStructTag(type).typeParams
  const normalized = sui.normalizeCoinType(quote)
  return normalized === sui.normalizeCoinType(SUI) ? SUI : normalized
}

/** Sum actual quote balances from live Sui objects; none require a Move type layout. */
async function tvl(api) {
  const [launches, presales] = await Promise.all(
    [LAUNCH, PRESALE].map(type => sui.getObjectsByType({ type, skipLayout: true })),
  )

  for (const { type, fields } of launches) {
    const quote = getQuoteType(type)
    const balance = BigInt(fields.real_quote_reserve) + BigInt(fields.opening_round_quote)
    if (quote !== TEST_QUOTE && balance > 0n) api.add(quote, balance.toString())
  }

  for (const { type, fields } of presales) {
    const quote = getQuoteType(type)
    const balance = BigInt(fields.quote)
    if (quote !== TEST_QUOTE && balance > 0n) api.add(quote, balance.toString())
  }
}

module.exports = {
  timetravel: false,
  methodology: 'Counts the on-chain quote assets in Blast bonding curves and opening-round escrow, plus presale quote escrow, including refunds until paid. Test quote tokens, virtual reserves, launched-token inventory, fee ledgers, treasury balances and liquidity migrated to external DEXs are excluded.',
  sui: { tvl },
}
