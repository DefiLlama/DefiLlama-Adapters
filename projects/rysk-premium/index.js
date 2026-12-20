const ADDRESSES = require('../helper/coreAssets.json')

// LeanGamma can hold whitelisted collateral even when no registered vault reports it.
const config = {
  hyperliquid: {
    vaultRegistry: '0x425ffAB71CEFc7aB96CBFbb75282e731234C1885',
    marginPools: [
      '0x2f74fb346336b11e3b61A96F2581CE9Bd7431d42', // margin pool hyperliquid
      '0xD841B7afb70e0a39ADA0115abc1d404DFd92d125',
    ],
    marginTokens: [ADDRESSES.hyperliquid.WHYPE, ADDRESSES.hyperliquid.USDC],
  },
  ethereum: {
    vaultRegistry: '0x12a86ae14992c5a5e8671d30cfd60289f9d0afbe',
    marginPools: [
      '0xeBBF94722F01533D0C2672DcF3b1643672dDB07f', // margin pool ethereum
    ],
    marginTokens: [
      ADDRESSES.ethereum.WETH, ADDRESSES.ethereum.USDC, ADDRESSES.ethereum.USDT,
      '0x44C7eD7fFDF8465c9d27F60AEC845EEd3d49d56e', // wCOINx
      '0xE7E553Cd128F0011777323A0b44a7b96EA1CB540', // wSPYx
    ],
  },
}

async function tvl(api) {
  const { vaultRegistry, marginPools, marginTokens } = config[api.chain]
  const allVaults = await api.call({ abi: 'function getAllVaults() view returns (address[])', target: vaultRegistry })
  // Physical vaults expose primaryAsset and secondaryAsset instead of collateralAsset.
  const collateralAsset = await api.multiCall({ abi: 'address:collateralAsset', calls: allVaults, permitFailure: true })
  const primaryAsset = await api.multiCall({ abi: 'address:primaryAsset', calls: allVaults, permitFailure: true })
  const secondaryAsset = await api.multiCall({ abi: 'address:secondaryAsset', calls: allVaults, permitFailure: true })
  const assets = [collateralAsset, primaryAsset, secondaryAsset]
  const ownerTokens = allVaults.map((vault, i) => [assets.map(tokens => tokens[i]).filter(Boolean), vault])

  await api.sumTokens({
    ownerTokens,
    owners: marginPools,
    tokens: [...marginTokens, ...assets.flat().filter(Boolean)],
  })
}

module.exports = {
  methodology: 'balance of all liquidity pools and margin pools deployed',
  ...Object.fromEntries(Object.keys(config).map(chain => [chain, { tvl }])),
};
