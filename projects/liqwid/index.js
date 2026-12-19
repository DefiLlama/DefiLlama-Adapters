const { sumTokensExport } = require('../helper/chain/cardano');
const { graphQuery } = require('../helper/http');

module.exports = {
  cardano: {
    // tvl: sumTokensExport({ scripts: scriptAddresses, }),
    tvl,
    borrowed,
    staking: sumTokensExport({ scripts: ["addr1w8arvq7j9qlrmt0wpdvpp7h4jr4fmfk8l653p9t907v2nsss7w7r4"], }),
    methodology: 'Adds up the Ada in the 16 action tokens and batch final token.'
  }
};

const endpoint = 'https://v2.api.liqwid.finance/graphql'
const ONE_DAY = 86400

const queryAdaLoans = `query($input: LoansInput){
  liqwid {
    data {
      loans(input: $input) {
        page
        pagesCount
        results {
          collaterals {
            qTokenAmount
            market {
              id
            }
          }
        }
      }
    }
  }
}
`

const query = `query($input: MarketsInput)  {
  liqwid {
    data {
      markets(input: $input) {
        page
        pagesCount
        results {
          id
          asset {
            id
            currencySymbol
            name
            decimals
          }
          supply
          liquidity
          borrow
          utilization
        }
      }
    }
  }
}
`

const tokenMapping = {
  Ada: 'lovelace',
  DJED: '8db269c3ec630e06ae29f74bc39edd1f87c819f1056206e879a1cd61446a65644d6963726f555344',
  USDM: 'c48cbb3d5e57ed56e276bc45f99ab39abe94e6cd7ac39fb402da47ad0014df105553444d',
  DAI: 'dai',
  USDC: 'usd-coin',
  USDT: 'tether',
}

const getToken = (market) => tokenMapping[market.id] ?? market.asset.currencySymbol + market.asset.name

async function getMarkets(pageIndex = 0, collectedMarkets = []) {
  const {
    liqwid: {
      data: { markets },
    },
  } = await graphQuery(endpoint, query, {
    input: {
      page: pageIndex,
    },
  })

  const allMarkets = [...collectedMarkets, ...markets.results]

  // Check if we've reached the last page
  if (pageIndex < markets.pagesCount - 1) {
    return await getMarkets(pageIndex + 1, allMarkets)
  }

  return allMarkets
}

const historicalMarketsQuery = `query($startDate: String!, $endDate: String!) {
  analytics {
    markets(startDate: $startDate, endDate: $endDate) {
      marketId
      current {
        supply
        borrow
      }
    }
  }
}`

function isHistoricalRun(api) {
  if (!api.timestamp) return false
  const dayStart = Math.floor(api.timestamp / ONE_DAY) * ONE_DAY
  const todayStart = Math.floor(Date.now() / 1000 / ONE_DAY) * ONE_DAY
  return dayStart < todayStart
}

async function getHistoricalMarkets(api, markets) {
  const dayStart = Math.floor(api.timestamp / ONE_DAY) * ONE_DAY
  const startDate = new Date(dayStart * 1000).toISOString()
  const endDate = new Date((dayStart + ONE_DAY) * 1000).toISOString()
  const data = await graphQuery(endpoint, historicalMarketsQuery, { startDate, endDate })

  const marketsById = new Map(markets.map((market) => [market.id, market]))
  const history = data.analytics.markets
    .map(({ marketId, current }) => {
      const market = marketsById.get(marketId)
      if (!market) return null
      return { market, liquidity: current.supply - current.borrow, borrow: current.borrow }
    })
    .filter(Boolean)

  if (!history.length) throw new Error(`No Liqwid market history found for ${startDate}`)

  return history
}

async function tvl(api) {
  const markets = await getMarkets()

  if (isHistoricalRun(api)) {
    const history = await getHistoricalMarkets(api, markets)
    history.forEach(({ market, liquidity }) => {
      add(api, market, liquidity)
    })
    return
  }

  markets.forEach((market) =>
    add(api, market, market.liquidity * 10 ** market.asset.decimals),
  )
}

function add(api, market, bal) {
  const token = getToken(market)
  if (!token) return; // LP markets (e.g. SNEK2-ADA) have no asset id - skip
  if (["usd-coin", "tether",].includes(token)) bal /= 1e8
  if (["dai",].includes(token)) bal /= 1e6
  api.add(token, bal, {
    skipChain: ['usd-coin', 'tether', 'dai'].includes(token)
  })
}

async function borrowed(api) {
  const markets = await getMarkets()

  if (isHistoricalRun(api)) {
    const history = await getHistoricalMarkets(api, markets)
    history.forEach(({ market, borrow }) => {
      add(api, market, borrow)
    })
    return
  }

  markets.forEach((market) => {
    add(api, market, market.borrow * 10 ** market.asset.decimals)
  })
}
