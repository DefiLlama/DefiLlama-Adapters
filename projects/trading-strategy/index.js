const { getConfig } = require('../helper/cache');
const { sumTokens2 } = require('../helper/unwrapLPs');

const chains = ["ethereum", "polygon", "base", "bsc", "arbitrum", "hyperliquid"]

// Calculate vault balances for all vaults on a specific chain holding any token
async function tvl(api) {

  // Get all indexed server-side data
  const protocolTVLReply = await getConfig('tradingstrategy-ai', 'https://tradingstrategy.ai/strategies/tvl')
  const strategies = Object.values(protocolTVLReply.strategies).filter((strat) => strat.chain_id == api.chainId)
  const enzymeVaults = strategies.filter((strat) => strat.asset_management_mode === 'enzyme').map(i => i.address)
  // lagoon vaults keep their assets in a safe, so read the vault's own totalAssets
  const lagoonVaults = strategies.filter((strat) => strat.asset_management_mode === 'lagoon').map(i => i.address)
  const otherVaults = strategies.filter((strat) => !['enzyme', 'lagoon'].includes(strat.asset_management_mode)).map(i => i.address)
  await api.erc4626Sum2({ calls: lagoonVaults, permitFailure: true })
  await sumTokens2({ api, owners: otherVaults, fetchCoValentTokens: true, })
  const tokens = await api.multiCall({ abi: 'address[]:getTrackedAssets', calls: enzymeVaults })
  return sumTokens2({ ownerTokens: tokens.map((t, i) => [t, enzymeVaults[i]]), api })
}


chains.forEach(chain => module.exports[chain] = { tvl })