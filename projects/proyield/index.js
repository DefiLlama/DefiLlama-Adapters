const ADDRESSES = require('../helper/coreAssets.json')

// Pro Yield 2.0 — Pro Yield Earn USDC (pydUSDC) on HyperEVM (chain id 999).
// Stock Morpho Vault V2 (ERC-4626) from Morpho's official factory, with the
// stock MorphoMarketV1AdapterV2 supplying USDC to Morpho Blue markets.
// The 1.0 vaults are archived and revoked and are not counted here.
const VAULT = '0xd97d2765D78017486209123D3eFc6E13F4fA0051'

async function tvl(api) {
  const totalAssets = await api.call({ abi: 'uint256:totalAssets', target: VAULT })
  api.add(ADDRESSES.hyperliquid.USDC, totalAssets)
}

module.exports = {
  doublecounted: true,
  methodology:
    "TVL is the totalAssets() of the Pro Yield Earn USDC vault (pydUSDC) on HyperEVM (chain id 999), denominated in USDC: USDC held idle in the vault plus USDC allocated through the stock MorphoMarketV1AdapterV2 to Morpho Blue markets. The vault is a stock Morpho Vault V2 (ERC-4626) deployed from Morpho's official factory; no custom Solidity. Pro Yield 1.0 vaults are archived and revoked and are not counted. The protocol has no token counted in TVL.",
  hyperliquid: {
    tvl,
  },
}
