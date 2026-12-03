const MARKETS = [
  "0x8f1CDFEa078D84d0a2f974c658f71CF4B54c5900", // WETH / USDG
  "0x75ae697448233142Ca295262b25B55e65856352E", // cbBTC / USDG
  "0xC11B5cEd0A906aF856937ea64aBEeEfF04ACfAd3", // WBTC / USDG
  "0x781435104117c5583c6D175784007Ca171d47f30", // USDe / USDG
  "0x7D81A78F6a52264E0064764b2b1250385E5e193A", // NVDA / USDG
  "0xa4CaCae0e5221d6B5a2B1630f7F6f36e6b9eF99a", // TSLA / USDG
  "0xDF97819e82A634ff82689c282067b74D574467A3", // AAPL / USDG
];

async function tvl(api) {
  const [collTokens, collAmts, debtTokens, idleAmts] = await Promise.all([
    api.multiCall({ abi: "address:collateral", calls: MARKETS }),
    api.multiCall({ abi: "uint256:totalCollateral", calls: MARKETS }),
    api.multiCall({ abi: "address:debtAsset", calls: MARKETS }),
    api.multiCall({ abi: "uint256:idle", calls: MARKETS }),
  ]);

  api.add(collTokens, collAmts);
  api.add(debtTokens, idleAmts);
}

async function borrowed(api) {
  const [debtTokens, totalDebts] = await Promise.all([
    api.multiCall({ abi: "address:debtAsset", calls: MARKETS }),
    api.multiCall({ abi: "uint256:totalDebt", calls: MARKETS }),
  ]);

  api.add(debtTokens, totalDebts);
}

module.exports = {
  methodology:
    "TVL is calculated as the sum of collateral locked and idle USDG liquidity across all 7 isolated LengoMarket contracts on Robinhood Chain (4663). Borrowed represents outstanding USDG debt.",
  robinhood: {
    tvl,
    borrowed,
  },
};
