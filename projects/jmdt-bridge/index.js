// JMDT Bridge: lock-and-mint bridge between JMDT Mainnet (chain id 7000700) and BNB Chain.
// Native JMDT is locked in JMDTVault on JMDT Mainnet; the bridge mints the BEP-20 JMDT
// (0x9597CbD05f0c3A15D322F66b7D036D561e5dD76d) 1:1 on BNB Chain and releases on burn.
// The vault only holds JMDT, the protocol's own token, so it is reported under `staking`
// and `tvl` is empty. The BEP-20 side is not counted (it is the minted representation).

const VAULT = '0x128a3E8dc39CF378FdF808ac5887fE9aCE538D3e'

async function staking(api) {
  // The SDK resolves the block for runs older than 2 hours and fails if it cannot;
  // live runs read the latest block.
  const balance = await api.getGasTokenBalance(VAULT)
  api.addCGToken('jupiter-meta-data-token', Number(balance) / 1e18)
}

module.exports = {
  methodology: 'Staking counts the native JMDT locked in the JMDT Mainnet bridge vault, which backs the JMDT minted 1:1 on BNB Chain. JMDT is the protocol\'s own token, so TVL is 0.',
  start: '2026-12-22', // first day with a coins.llama.fi price for JMDT
  jmdt: {
    tvl: () => ({}),
    staking,
  },
}
