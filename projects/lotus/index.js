const { getLogs } = require('../helper/cache/getLogs')

const CORE = '0xc4f0973abc48418BBc897ad6E24defa067AD53c7'
const LOTUS_USD = '0x14428185831F8ceC813Bd83e2B707c475BCf4d86'
const FROM_BLOCK = 26430010
const marketCreated = 'event MarketCreated(bytes32 indexed id, (address loanToken, address riskEngine, address liquidationModule, bytes32 trancheConfigsHash) marketParams)'
const trancheConfigs = 'function getTrancheConfigs(bytes32) view returns ((address collateralToken, address oracle, uint128 lltv)[])'
const marketTranches = 'function getMarketTranches(bytes32) view returns ((uint128 supplyAssets, uint64 fee, uint64 lastUpdate, uint256 supplyShares, uint128 borrowAssets, uint128 borrowShares)[])'

async function markets(api) {
  if (await api.getBlock() < FROM_BLOCK) return []
  const logs = await getLogs({ api, target: CORE, fromBlock: FROM_BLOCK, eventAbi: marketCreated, onlyArgs: true, extraKey: 'market-created-v1' })
  return [...new Map(logs.map(log => [log.id, log])).values()]
}

async function addBalances(api, tokens, balances) {
  for (let i = 0; i < tokens.length; i++) {
    if (BigInt(balances[i]) === 0n) continue
    if (tokens[i].toLowerCase() === LOTUS_USD.toLowerCase()) {
      // lotusUSD has 18 share decimals; convertToAssets returns USDC's raw 6-decimal units.
      // Value only shares held by core (or borrowed), never the entire reserve as well.
      const asset = await api.call({ target: LOTUS_USD, abi: 'address:asset' })
      const assets = await api.call({ target: LOTUS_USD, abi: 'function convertToAssets(uint256) view returns (uint256)', params: [balances[i]] })
      api.add(asset, assets)
    } else api.add(tokens[i], balances[i])
  }
}

async function tvl(api) {
  const list = await markets(api)
  if (!list.length) return
  const configs = await api.multiCall({ target: CORE, abi: trancheConfigs, calls: list.map(log => log.id) })
  // Core custody is shared by all markets/tranches: count each token balance once.
  const tokens = [...new Set(list.flatMap((log, i) => [log.marketParams.loanToken, ...configs[i].map(c => c.collateralToken)]).map(t => t.toLowerCase()))]
  const balances = await api.multiCall({ abi: 'erc20:balanceOf', calls: tokens.map(target => ({ target, params: [CORE] })) })
  await addBalances(api, tokens, balances)
}

async function borrowed(api) {
  const list = await markets(api)
  if (!list.length) return
  const tranches = await api.multiCall({ target: CORE, abi: marketTranches, calls: list.map(log => log.id) })
  const totals = {}
  list.forEach((log, i) => {
    const token = log.marketParams.loanToken.toLowerCase()
    totals[token] = (totals[token] || 0n) + tranches[i].reduce((sum, t) => sum + BigInt(t.borrowAssets), 0n)
  })
  await addBalances(api, Object.keys(totals), Object.values(totals).map(String))
}

module.exports = {
  methodology: 'Counts collateral and unborrowed loan tokens held by the Lotus core, once per token across all markets and tranches. lotusUSD shares are converted to USDC using onchain convertToAssets; its reserves and lending-vault receipts are not added again. Borrowed reports stored tranche borrowAssets separately, excluding interest not yet accrued onchain.',
  ethereum: { tvl, borrowed },
}
