// Native Core deposit vaults, one per source chain: https://docs.native.org/native-dev/build-with-native/deposit-withdraw/vault-contract.md
// Each deposit is wrapped into a Native Lend pool (wNLP), so these assets are also in Native Lend's TVL.
const config = {
  ethereum: '0xc91807C59B354437eaE0dE32F153c06665cD2270',
  bsc: '0xd7AFd8FbEcC1AE7a4Ce5b93eb59D76F967D0Dea7',
  arbitrum: '0x5d4C35e9C9a06061BA80e34b531BBA88bF9952Bc',
  base: '0x79292d171531673Ff97035315Fda568189c3c8A5',
  morph: '0x4798dee6e67512ea43f87ed63567b4be87b34df1',
  robinhood: '0xcf7b55c544b579a09b54f5a4da3e1ba476c04364',
}

module.exports = {
  doublecounted: true,
  methodology: 'Counts assets deposited into Native Core through its DepositWithdrawVault on each source chain. Deposits are held as Native Lend pool shares (wNLP), valued at the underlying token amount they redeem for.',
}

Object.entries(config).forEach(([chain, vault]) => {
  module.exports[chain] = {
    tvl: async (api) => {
      const tokens = await api.call({ target: vault, abi: 'address[]:getSupportedUnderlyings' })
      const wnlps = await api.multiCall({ target: vault, abi: 'function wrappedNLPByUnderlying(address) view returns (address)', calls: tokens })
      const bals = await api.multiCall({ abi: 'erc20:balanceOf', calls: wnlps.map(w => ({ target: w, params: vault })) })
      const amounts = await api.multiCall({ abi: 'function getNlpByWnlp(uint256) view returns (uint256)', calls: wnlps.map((w, i) => ({ target: w, params: bals[i] })) })
      api.add(tokens, amounts)
    },
  }
})
