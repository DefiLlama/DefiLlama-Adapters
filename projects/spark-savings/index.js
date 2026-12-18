const CONFIG = {
  ethereum: {
    susdc: { target: '0xBc65ad17c5C0a2A4D159fa5a503f4992c7B545FE', fromBlock: 21969024 },
    sparkVaultUsdc: { target: '0x28B3a8fb53B741A8Fd78c0fb9A6B2393d896a43d', fromBlock: 23484422 },
    sparkVaultPyusd: { target: '0x80128DbB9f07b93DDE62A6daeadb69ED14a7D354', fromBlock: 23919207 },
    sparkVaultUsdt: { target: '0xe2e7a17dFf93280dec073C995595155283e3C372', fromBlock: 23484439 },
    sparkVaultEth: { target: '0xfE6eb3b609a7C8352A241f7F3A21CEA4e9209B8f', fromBlock: 23484474 },
  },
  base: {
    susdc: { target: '0x3128a0F7f0ea68E7B7c9B00AFa7E41045828e858', fromBlock: 27123520 },
  },
  arbitrum: {
    susdc: { target: '0x940098b108fB7D0a7E374f6eDED7760787464609', fromBlock: 311940473 },
    sparkVaultUsdt: { target: '0x45d91340B3B7B96985A72b5c678F7D9e8D664b62', fromBlock: 476542096 },
  },
  optimism: {
    susdc: { target: '0xCF9326e24EBfFBEF22ce1050007A43A3c0B6DB55', fromBlock: 136322256 },
  },
  unichain: {
    susdc: { target: '0x14d9143BEcC348920b68D123687045db49a016C6', fromBlock: 16485924 },
  },
  avax: {
    sparkVaultUsdc: { target: '0x28B3a8fb53B741A8Fd78c0fb9A6B2393d896a43d', fromBlock: 69983672 },
  },
  xlayer: {
    sparkVaultUsdc: { target: '0xf90E63079D97a0A1f479b2b168457F420CAFf6ba', fromBlock: 70253247 },
    sparkVaultUsdt: { target: '0xc358c90D32375721Cb3924320Fdc2F8B694347Ca', fromBlock: 64647795 },
  },
  robinhood: {
    startTimestamp: 1780502433,
    sparkVaultUsdg: { target: '0xde770c84FE66E063336b31737cFE9790f18c4087', fromBlock: 31331 },
  }
}

async function tvl(api) {
  const { startTimestamp, susdc, ...sparkVaults } = CONFIG[api.chain]
  if (startTimestamp && api.timestamp < startTimestamp) return

  const block = await api.getBlock() // pin one block, so every read below sees the same vault state
  if (susdc && block >= susdc.fromBlock) {
    api.add(susdc.target, await api.call({ abi: 'erc20:totalSupply', target: susdc.target }))
  }

  const vaults = Object.values(sparkVaults)
    .filter(({ fromBlock }) => block >= fromBlock)
    .map(({ target }) => target)
  if (!vaults.length) return

  const underlyings = await api.multiCall({ abi: 'address:asset', calls: vaults })
  const outstanding = await api.multiCall({ abi: 'uint256:assetsOutstanding', calls: vaults })
  const idle = await api.multiCall({ abi: 'erc20:balanceOf', calls: vaults.map((vault, i) => ({ target: underlyings[i], params: [vault] })) })
  const outstandingShares = await api.multiCall({ abi: 'function convertToShares(uint256) view returns (uint256)', calls: vaults.map((vault, i) => ({ target: vault, params: [outstanding[i]] })) })

  // idle liquidity counts as the underlying token, the rest as vault shares, which the Spark parent excludes
  api.add(underlyings, idle)
  api.add(vaults, outstandingShares)
}

module.exports = {
  methodology: 'Counts sUSDC supply and Spark Savings vault deposits. Idle liquidity held in each vault is tracked as the underlying token so it is included in the Spark parent TVL, while funds deployed to the Spark Liquidity Layer (assetsOutstanding) are tracked as vault share tokens so the parent listing can exclude them and avoid double counting.',
  start: '2025-03-03',
  ...Object.fromEntries(
    Object.keys(CONFIG).map((chain) => [
      chain,
      { tvl },
    ])
  ),
}