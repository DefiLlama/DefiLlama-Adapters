const { getLogs2 } = require('../helper/cache/getLogs')

const abi = {
  getPoolCount: 'uint256:getPoolCount',
  getPoolByIndex: 'function getPoolByIndex(uint256) view returns (tuple(uint256 index, uint8 poolType, address owner, address token, address currency, address fundManager, address router, uint256, uint256, uint256, uint256, uint256, uint256, uint256, uint256, uint256, uint256, uint256, uint256, uint256, uint256, uint256, uint256, uint256, uint8, uint8, uint256, uint256, uint256, uint256, uint256, int256, string, string, bytes32, bytes32, bytes32, uint256, uint256, uint256, bool))',
  getMicroSalesCount: 'uint256:getMicroSalesCount',
  getMicroSale: 'function getMicroSale(uint256) view returns (tuple(uint256 index, uint8 microSaleType, address owner, address token, address currency, address fundManager, address router, uint256, uint256, uint256, uint256, uint256, uint256, uint8, uint256, uint256, uint256, uint256, uint256, string, string, uint256, uint256, int256))',
  vaultCurrency: 'address:currency',
}

const curveCreated = 'event BondingCurvePoolCreated(uint256 indexed index, address indexed fundManager, address owner, address token, address quoteToken, uint256 timestamp)'
const protectionFunded = 'event ProtectionFunded(address indexed fm, address vault, uint256 fund, uint256 totalPositionTokens, uint256 windowEnd)'

const config = {
  bsc: { launchpad: '0xD9CcE715619fA9082d21375B6B37A3a0d99138F4', fromBlock: 68571434, curveFromBlock: 111221100 },
}

async function tvl(api) {
  const { launchpad, fromBlock, curveFromBlock } = config[api.chain]

  const pools = await api.fetchList({ lengthAbi: abi.getPoolCount, itemAbi: abi.getPoolByIndex, target: launchpad })
  const microSales = await api.fetchList({ lengthAbi: abi.getMicroSalesCount, itemAbi: abi.getMicroSale, target: launchpad })
  const curves = await getLogs2({ api, target: launchpad, eventAbi: curveCreated, fromBlock: curveFromBlock, extraKey: 'curves' })
  const protections = await getLogs2({ api, target: launchpad, eventAbi: protectionFunded, fromBlock, extraKey: 'protections' })
  const vaults = protections.map(l => l.vault)
  const vaultCurrencies = await api.multiCall({ abi: abi.vaultCurrency, calls: vaults })

  const tokensAndOwners = [
    ...pools.map(p => [p.currency, p.fundManager]),
    ...microSales.map(m => [m.currency, m.fundManager]),
    ...curves.map(c => [c.quoteToken, c.fundManager]),
    ...vaults.map((v, i) => [vaultCurrencies[i], v]),
  ]
  return api.sumTokens({ tokensAndOwners })
}

module.exports = {
  methodology: 'Counts the quote assets (BNB or stablecoins) held in every CheesePad sale escrow: each presale, fair launch, subscription and MicroSale fund manager, each Melt Curve bonding-curve fund manager before graduation, and each Protected Sale vault. Only the quote asset is counted, not the project tokens these contracts also hold. Funds leave these contracts at finalization, graduation or refund, so the total reflects money currently committed to live or unsettled launches.',
}

Object.keys(config).forEach(chain => {
  module.exports[chain] = { tvl }
})
