// Each Uniswap v4 pool's treasury lends the pool's tokens to Aave and Euler v2 between swaps and places them as
// just-in-time liquidity when a swap arrives, so its TVL is the treasury's shares in those lending vaults.
const pools = [
  {
    // USDrf / USDC: hook 0x78D792eA0c1e125839ce12163c4D1FDf0158fAc8
    treasury: '0xDFFa7b67cAD490a6e5AEab414E8f6513723E0C40',
    vaults: ['0x531E90a2376902DE8915789Fcc1075e3B0c153E7', '0xEf240d6f1f2373bE393153F3125a3B514b204775'],
  },
  {
    // sUSDrf / USDrf: hook 0xFd1A7b704f5283Cc187Cd408fb57Da630B3a3AC8
    treasury: '0xc4729BbAF23Fc8801e1Fd7f8739d4FB5dC6d7775',
    vaults: ['0x0F4E2AF3042FdECC3A10707252e8d617DB3B35c3', '0x0Ee3807A399BFC5F58ed88faEf1a4A40F0EA0601'],
  },
]

async function tvl(api) {
  const calls = pools.flatMap(({ treasury, vaults }) => vaults.map((target) => ({ target, params: [treasury] })))
  const shares = await api.multiCall({ abi: 'erc20:balanceOf', calls })
  const assets = await api.multiCall({
    abi: 'function convertToAssets(uint256) view returns (uint256)',
    calls: calls.map(({ target }, i) => ({ target, params: [shares[i]] })),
  })
  const tokens = await api.multiCall({ abi: 'address:asset', calls: calls.map(({ target }) => target) })
  api.add(tokens, assets)
}

module.exports = {
  doublecounted: true,
  methodology:
    "Assets of the two Uniswap v4 hook pools' treasuries, which lend the pools' USDC, USDrf and sUSDrf to Aave and Euler v2 between swaps. Counted as the underlying value of the treasuries' vault shares.",
  start: '2026-11-26',
  ethereum: { tvl },
}
