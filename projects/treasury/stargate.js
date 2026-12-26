const { walletConfig, stargateTreasuryExports } = require('../helper/stargateTreasury')

module.exports = {
  // Stargate DAO was dissolved and its treasury went to LayerZero Foundation, tracked in treasury/layerzero.js from here on
  // https://www.linkedin.com/pulse/stargate-stg-layerzero-interface-value-transfer-stargate-finance-tay0e
  deadFrom: '2025-08-24',
  ...stargateTreasuryExports(walletConfig),
}
