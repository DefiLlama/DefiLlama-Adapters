const VAULTS = [
  '0x585b8e4160607339ff425baf75b22506c1779fc2', // fUSDC
  '0x91134a0450628846b3853e93444a7cd20a02f4ba', // fUSDT
  '0xb69ed9420bb2448391f10c8824632be48f6db4e9', // sliceUSDC
  '0x098a4186e80cebc7becc9cbe74596e375d410ec7', // sliceUSDT
]
const ASYNC_VAULTS = [
  '0xbF74152887FB62e33A8f54D07f5a1C77f0a085d1', // enUSDC
]

async function tvl(api) {
  await api.erc4626Sum2({ calls: [...VAULTS, ...ASYNC_VAULTS] })

  // async vaults deposit into the vaults above, so remove that part to avoid counting it twice
  const tokens = await api.multiCall({ abi: 'address:asset', calls: VAULTS })
  const wallets = await api.multiCall({ abi: 'address:safe', calls: ASYNC_VAULTS })
  for (const wallet of wallets) {
    const shares = await api.multiCall({ abi: 'erc20:balanceOf', calls: VAULTS.map((target) => ({ target, params: [wallet] })) })
    const assets = await api.multiCall({ abi: 'function convertToAssets(uint256) view returns (uint256)', calls: VAULTS.map((target, i) => ({ target, params: [shares[i]] })) })
    assets.forEach((amount, i) => api.add(tokens[i], -BigInt(amount)))
  }
}

module.exports = {
  methodology: 'TVL is the totalAssets of the Enmonetic vaults, which allocate deposits to lending markets such as Aave, Compound, Fluid and Morpho.',
  start: '2026-09-14', // USDC vault deploy
  doublecounted: true,
  ethereum: { tvl },
}
