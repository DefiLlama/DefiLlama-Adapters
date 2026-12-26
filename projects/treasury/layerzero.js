const { walletConfig, stargateTreasuryExports, ZRO, ZRO_BUYBACK_WALLET } = require('../helper/stargateTreasury')

// STG stays an own token: LayerZero acquired it with Stargate and it converts to ZRO at a fixed rate
const config = Object.fromEntries(Object.entries(walletConfig).map(([chain, chainConfig]) => {
  if (['fantom', 'metis'].includes(chain)) return [chain, chainConfig] // no ZRO there
  return [chain, { ...chainConfig, ownTokens: [...chainConfig.ownTokens, ZRO] }]
}))
config.ethereum.ownTokenOwners = [ZRO_BUYBACK_WALLET]

module.exports = {
  start: '2025-08-24', // Stargate DAO approved the acquisition, treasury included, on 2025-08-23
  ...stargateTreasuryExports(config),
}
