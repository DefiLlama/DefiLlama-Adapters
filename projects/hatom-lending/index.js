const { sumTokens, call, } = require('../helper/chain/elrond')
const { cachedGraphQuery } = require('../helper/cache')
const { nullAddress } = require('../helper/tokenMapping')

const hatom = 'HTM-f51d55'

async function getMoneyMarkets() {
  const { queryMoneyMarket: res } = await cachedGraphQuery('hatom-TVLLendingProtocolQuery', 'https://mainnet-api.hatom.com/graphql', `
    query QueryMoneyMarket {
      queryMoneyMarket {
        address
        underlying {
          name
          decimals
          id
        }
      }
    }
  `)
  const seenAddresses = new Set()
  return res.filter(i => {
    if (seenAddresses.has(i.address)) return false
    seenAddresses.add(i.address)
    if (i.underlying.id === 'EGLD') i.underlying.id = nullAddress
    return true
  })
}

const tvl = async () => {
  const moneyMarkets = await getMoneyMarkets()
  return sumTokens({ owners: moneyMarkets.map(i => i.address), })
};

const borrowed = async (api) => {
  const moneyMarkets = await getMoneyMarkets()
  const tokens = moneyMarkets.map(i => i.underlying.id)
  const bals = await Promise.all(moneyMarkets.map(i => call({ target: i.address, abi: 'getTotalBorrows', responseTypes: ['number'] })))
  api.addTokens(tokens, bals)
};

module.exports = {
  timetravel: false,
  elrond: {
    tvl,
    borrowed,
  },
};
