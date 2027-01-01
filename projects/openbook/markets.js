const sdk = require('@defillama/sdk')
const { blacklistedTokens_default } = require('../helper/solana')
const { MARKET_STATE_LAYOUT_V3_MINIMAL } = require('../helper/utils/solana/layouts/openbook-layout')

const blacklistedTokens = new Set(blacklistedTokens_default)

// Serum v3 and its fork OpenBook v1 share the market layout. Both are dead, and listing their markets needs a
// getProgramAccounts scan that the production rpc cannot serve (750k markets for openbook, "fetch failed" for serum).
// So each adapter reads a fixed list instead: the top 100 OpenBook markets (99.89% of TVL) and top 500 Serum markets
// (99.42% of TVL) from the 2026-12-31 full program scan. The lists are not refreshed.
const config = {
  serum: { programId: '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin', markets: require('./serum.json') },
  openbook: { programId: 'srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX', markets: require('./openbook.json') },
}

// market state from baseMint to quoteFeesAccrued
const MARKET_SLICE = { offset: 53, length: MARKET_STATE_LAYOUT_V3_MINIMAL.span }

function serumMarketsTvl(protocol) {
  const { programId, markets } = config[protocol]

  return async function tvl(api) {
    // 100 markets per getMultipleAccounts call
    const infos = await sdk.chains.svm.getAccounts({ chain: api.chain, accounts: markets, dataSlice: MARKET_SLICE, chunkSize: 100, concurrency: 1 })
    infos.forEach((info) => {
      if (!info || info.owner !== programId) return
      const data = Buffer.from(info.data[0], 'base64')
      if (data.length < MARKET_SLICE.length) return
      const market = MARKET_STATE_LAYOUT_V3_MINIMAL.decode(data)
      const baseToken = market.baseMint.toBase58()
      const quoteToken = market.quoteMint.toBase58()
      if (!blacklistedTokens.has(baseToken)) api.add(baseToken, market.baseDepositsTotal.add(market.baseFeesAccrued).toString())
      if (!blacklistedTokens.has(quoteToken)) api.add(quoteToken, market.quoteDepositsTotal.add(market.quoteFeesAccrued).toString())
    })
  }
}

module.exports = { serumMarketsTvl }
