const VAULTS = [
  "0xef084929164d10842635d2b29c8a6b421b0d521e", // ALOR Multi-Asset Vault
  "0xc250211F1AF3de5C6486903B004F679b0aCa9334", // MAG7 Tech & Volatility Vault
  "0xc555a815E3864b7b75997A607062714746eA4F04", // BOIL Time-Decay Vault
];

const USDC_BSC = "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d";

async function tvl(api) {
  const reserves = await api.multiCall({
    abi: "uint256:reserveUsdcValueUSD",
    calls: VAULTS,
  });
  reserves.forEach((val) => {
    api.add(USDC_BSC, val);
  });
}

module.exports = {
  methodology:
    "Tracks on-chain USDC reserve buffers and Aave V3 BSC yield-bearing reserves held across Aliora Vault Protocol BEP-20 strategy vaults (ALOR, MAG7, BOIL) on BNB Smart Chain.",
  bsc: {
    tvl,
  },
};
