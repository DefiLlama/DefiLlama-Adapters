const CONFIG = {
  ethereum: {
    susdc: '0xBc65ad17c5C0a2A4D159fa5a503f4992c7B545FE',
    sparkVaultUsdc: '0x28B3a8fb53B741A8Fd78c0fb9A6B2393d896a43d',
    sparkVaultPyusd: '0x80128DbB9f07b93DDE62A6daeadb69ED14a7D354',
    sparkVaultUsdt: '0xe2e7a17dFf93280dec073C995595155283e3C372',
    sparkVaultEth: '0xfE6eb3b609a7C8352A241f7F3A21CEA4e9209B8f',
  },
  base: {
    susdc: '0x3128a0F7f0ea68E7B7c9B00AFa7E41045828e858',
  },
  arbitrum: {
    susdc: '0x940098b108fB7D0a7E374f6eDED7760787464609',
    sparkVaultUsdt: '0x45d91340B3B7B96985A72b5c678F7D9e8D664b62',
  },
  optimism: {
    susdc: '0xCF9326e24EBfFBEF22ce1050007A43A3c0B6DB55',
  },
  unichain: {
    susdc: '0x14d9143BEcC348920b68D123687045db49a016C6',
  },
  avax: {
    sparkVaultUsdc: '0x28B3a8fb53B741A8Fd78c0fb9A6B2393d896a43d',
  },
  xlayer: {
    sparkVaultUsdc: '0xf90E63079D97a0A1f479b2b168457F420CAFf6ba',
    sparkVaultUsdt: '0xc358c90D32375721Cb3924320Fdc2F8B694347Ca',
  },
  robinhood: {
    sparkVaultUsdg: '0xde770c84FE66E063336b31737cFE9790f18c4087',
  }
}

async function tvl(api) {
  await api.getBlock() // pin one block, so both rounds of reads see the same vault state
  const { susdc, ...sparkVaults } = CONFIG[api.chain]
  const vaults = Object.values(sparkVaults)
  const [susdcSupply, underlyings, outstanding] = await Promise.all([
    susdc && api.call({ abi: 'erc20:totalSupply', target: susdc }),
    api.multiCall({ abi: 'address:asset', calls: vaults }),
    api.multiCall({ abi: 'uint256:assetsOutstanding', calls: vaults }),
  ])
  if (susdc) api.add(susdc, susdcSupply)
  const [idle, outstandingShares] = await Promise.all([
    api.multiCall({ abi: 'erc20:balanceOf', calls: vaults.map((vault, i) => ({ target: underlyings[i], params: [vault] })) }),
    api.multiCall({ abi: 'function convertToShares(uint256) view returns (uint256)', calls: vaults.map((vault, i) => ({ target: vault, params: [outstanding[i]] })) }),
  ])

  // idle liquidity counts as the underlying token, the rest as vault shares, which the Spark parent excludes
  api.add(underlyings, idle)
  api.add(vaults, outstandingShares)
}

module.exports = {
  methodology: 'Counts sUSDC supply and Spark Savings vault deposits. Liquidity held by a vault is counted as its underlying token, and the part taken by the Spark Liquidity Layer as vault shares.',
  start: '2025-03-03',
  ...Object.fromEntries(
    Object.keys(CONFIG).map((chain) => [
      chain,
      { tvl },
    ])
  ),
}