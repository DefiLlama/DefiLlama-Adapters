const sdk = require('@defillama/sdk')
const { getConfig } = require('../helper/cache')
const { get } = require('../helper/http')
const { sumTokens } = require('../helper/sumTokens')

const { stellar } = sdk.chains

const XRPL_TVL_URL = 'https://xrp.memedeck.fun/api/defillama/tvl'
const STELLAR_TVL_URL = 'https://xlm.memedeck.fun/api/defillama/tvl'

async function getIssuers(cacheKey, url) {
  const payload = await getConfig(cacheKey, undefined, {
    fetcher: async () => {
      const data = await get(url)
      if (!Array.isArray(data?.bondingIssuers)) {
        throw new Error(`Invalid MemeDeck API response from ${url}: ${data?.error || 'missing bondingIssuers'}`)
      }
      return data
    },
  })
  if (!Array.isArray(payload?.bondingIssuers)) {
    throw new Error(`No valid MemeDeck discovery data available for ${cacheKey}`)
  }
  return payload.bondingIssuers
}

async function tvlXrpl(api) {
  const issuers = await getIssuers('memedeck/xrpl', XRPL_TVL_URL)
  if (!issuers.length) return
  return sumTokens({ api, chain: 'ripple', owners: issuers })
}

async function tvlStellar(api) {
  const issuers = await getIssuers('memedeck/stellar', STELLAR_TVL_URL)
  for (const address of issuers) {
    const stroops = await stellar.getNativeBalance({ address })
    if (Number(stroops) > 0) api.add('XLM', stroops)
  }
}

module.exports = {
  timetravel: false,
  methodology:
    'Counts native XRP/XLM locked in live (pre-graduation) MemeDeck bonding issuer accounts. Graduated XRPL AMM and Stellar liquidity pools are excluded as they live on the native chain DEXs. Issuer discovery comes from MemeDeck APIs; balances are read on-chain.',
  ripple: { tvl: tvlXrpl },
  stellar: { tvl: tvlStellar },
}
