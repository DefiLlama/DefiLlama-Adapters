// BasketCoin TVL adapter.
// Reads official Vault reserve via reserves(1, USDC), not USDC.balanceOf(vault),
// so accruedFees that sit in the vault wallet are excluded.

const VAULT = '0xf1CA2eee2ab96290C799Df2006E41197B71244c9'
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'
const RESERVES_ABI = 'function reserves(uint256,address) view returns (uint256)'

async function tvl(api) {
  const reserve = await api.call({
    target: VAULT,
    abi: RESERVES_ABI,
    params: [1, USDC],
  })
  api.add(USDC, reserve)
}

module.exports = {
  methodology:
    'TVL is the official USDC reserve of BasketVault on Base, read via reserves(1, USDC). Accrued protocol fees that remain in the vault USDC balanceOf are excluded.',
  start: 1795087685, // Uniswap v3 USDC/BKT pool created 2026-11-19 11:28:05 UTC; token and vault were deployed the same day
  base: {
    tvl,
  },
}
