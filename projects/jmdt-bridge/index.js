// JMDT Bridge: lock-and-mint bridge between JMDT Mainnet (chain id 7000700) and BNB Chain.
// Native JMDT is locked in JMDTVault on JMDT Mainnet; the bridge mints the BEP-20 JMDT
// (0x9597CbD05f0c3A15D322F66b7D036D561e5dD76d) 1:1 on BNB Chain and releases on burn.
// TVL = the native JMDT held by the vault. The BEP-20 side is not counted (it is the
// minted representation of the same tokens).

const VAULT = '0x128a3E8dc39CF378FdF808ac5887fE9aCE538D3e'

async function tvl(api) {
  const balance = await api.provider.getBalance(VAULT)
  api.addCGToken('jupiter-meta-data-token', Number(balance) / 1e18)
}

module.exports = {
  methodology: 'TVL is the native JMDT locked in the JMDT Mainnet bridge vault, which backs the JMDT minted 1:1 on BNB Chain.',
  start: '2026-12-01',
  jmdt: { tvl },
}
