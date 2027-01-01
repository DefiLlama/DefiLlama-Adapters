const { getCache, setCache } = require('../helper/cache')
const { get } = require('../helper/http')
const { sliceIntoChunks, sleep } = require('../helper/utils')

const LIQUIDITY_URL = 'https://abc.endjgfsv.link/swap/scan/liquidityall'
const ONE_DAY_MS = 24 * 60 * 60 * 1000
const RECENT_RUN_WINDOW = 2 * 60 * 60

module.exports = {
  misrepresentedTokens: true,
  isHeavyProtocol: true,
  timetravel: true,
  tron: {
    tvl: httpTvl,
  },
}

async function httpTvl(api) {
  const { data } = await get(LIQUIDITY_URL)
  const isRecentRun = !api.timestamp || Date.now() / 1e3 - api.timestamp < RECENT_RUN_WINDOW

  if (isRecentRun) {
    const latest = data[data.length - 1]
    if (latest.time <= Date.now() - ONE_DAY_MS) {
      throw new Error("No recent data found")
    }
    api.addUSDValue(+latest.liquidity)
    return
  }

  const target = api.timestamp * 1000
  let selected
  for (const point of data) {
    if (point.time <= target && (!selected || point.time > selected.time)) {
      selected = point
    }
  }
  if (!selected || target - selected.time > ONE_DAY_MS) {
    throw new Error("No historical data found")
  }
  api.addUSDValue(+selected.liquidity)
}

async function tvl(api) {
  const factories = [
    'TXk8rQSAvPvBBNtqSoY6nCfsXWCSSpTVQF',  // v1
    'TB2LM4iegvhPJGWn9qizeefkPMm7bqqaMs',  // v1.5
  ]
  let allPairs = []

  for (const factory of factories) {
    const { pairs = [] } = await getCache('sunswap', factory)
    const length = await api.call({ abi: 'uint256:tokenCount', target: factory, })
    const tokenCalls = []
    for (let i = pairs.length; i < length; i++) {
      tokenCalls.push(i)
    }

    if (tokenCalls.length) {
      const tokens = await api.multiCall({ abi: 'function getTokenWithId(uint256) view returns (address)', calls: tokenCalls, target: factory, })
      const newPairs = await api.multiCall({ abi: 'function getExchange(address) view returns (address)', calls: tokens, target: factory, })
      pairs.push(...newPairs)
      await setCache('sunswap', factory, { pairs })
    }
    
    allPairs = allPairs.concat(pairs)
  }

  const multicallContract = 'TEazPvZwDjDtFeJupyo7QunvnrnUjPH8ED'
  const chunks = sliceIntoChunks(allPairs, 500)

  for (const calls of chunks) {
    const trxBalance = await api.multiCall({ abi: 'function getEthBalance(address) view returns (uint256)', calls, target: multicallContract, })
    api.addGasToken(trxBalance)
    api.addGasToken(trxBalance)  // adding twice to add token balance on the LP
    await sleep(4500)
  }
}