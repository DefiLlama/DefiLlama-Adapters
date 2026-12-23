const { getLogs } = require('../helper/cache/getLogs')

const CORE = '0xc4f0973abc48418BBc897ad6E24defa067AD53c7'
const FROM_BLOCK = 26430010
const marketCreated = 'event MarketCreated(bytes32 indexed id, (address loanToken, address riskEngine, address liquidationModule, bytes32 trancheConfigsHash) marketParams)'
const trancheConfigs = 'function getTrancheConfigs(bytes32) view returns ((address collateralToken, address oracle, uint128 lltv)[])'
const marketTranches = 'function getMarketTranches(bytes32) view returns ((uint128 supplyAssets, uint64 fee, uint64 lastUpdate, uint256 supplyShares, uint128 borrowAssets, uint128 borrowShares)[])'

async function markets(api) {
  if (await api.getBlock() < FROM_BLOCK) return []
  const logs = await getLogs({ api, target: CORE, fromBlock: FROM_BLOCK, eventAbi: marketCreated, onlyArgs: true, extraKey: 'market-created-v1' })
  return [...new Map(logs.map(log => [log.id, log])).values()]
}

async function tvl(api) {
  const list = await markets(api)
  if (!list.length) return
  const configs = await api.multiCall({ target: CORE, abi: trancheConfigs, calls: list.map(log => log.id) })
  // Core custody is shared by all markets/tranches: count each token balance once.
  const tokens = list.flatMap((log, i) => [log.marketParams.loanToken, ...configs[i].map(c => c.collateralToken)])
  return api.sumTokens({ owner: CORE, tokens })
}

async function borrowed(api) {
  const list = await markets(api)
  if (!list.length) return
  const tranches = await api.multiCall({ target: CORE, abi: marketTranches, calls: list.map(log => log.id) })
  list.forEach((log, i) => {
    tranches[i].forEach(t => api.add(log.marketParams.loanToken, t.borrowAssets))
  })
}

module.exports = {
  methodology: 'Counts collateral and unborrowed loan tokens held by the Lotus core, once per token across all markets and tranches. Borrowed reports stored tranche borrowAssets separately, excluding interest not yet accrued onchain.',
  ethereum: { tvl, borrowed },
}
