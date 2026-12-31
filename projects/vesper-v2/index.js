// Vesper 2 (backend of Odyssey Earn). Users deposit collateral to mint a pegged token (USDv / ETHv);
// each token's Treasury holds the collateral, idle or in a yield vault.
// The Treasury is read from the pegged token at each block: both moved to a v2 Treasury in December 2026.
const PEGGED_TOKENS = [
  '0xc9ad6ed9f522e8ac2de8ffc8b081005cce50c8ab', // USDv
  '0x2d376b65dcd18f67e596c4cf815ecadb960e0dea', // ETHv
]

async function tvl(api) {
  const treasuries = await api.multiCall({ abi: 'address:treasury', calls: PEGGED_TOKENS })
  for (const treasury of treasuries) {
    const tokens = await api.call({ target: treasury, abi: 'function whitelistedTokens() view returns (address[])' })
    const balances = await api.multiCall({ target: treasury, abi: 'function withdrawable(address) view returns (uint256)', calls: tokens })
    api.add(tokens, balances)
  }
}

module.exports = {
  start: '2026-06-02',
  methodology: 'Counts the collateral (currently USDC and WETH) backing the USDv and ETHv pegged tokens: the current Treasury of each token reports the withdrawable amount of each whitelisted collateral token, idle or in its yield vault. Staked USDv/ETHv (sUSDv/sETHv) is excluded since it is minted against that same collateral.',
  ethereum: { tvl },
}
