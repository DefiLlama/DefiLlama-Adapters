// Gold Standard Protocol: GSUSD, a stablecoin minted against tokenized gold.

// GoldVault wires the oracle, silo factory and stability pool, and governance can rotate each.
const GOLD_VAULT = '0x9BDd28CEF1DFf26ce2401aD2A33eb521afa32146'

async function tvl(api) {
  const [oracle, siloFactory, stabilityPool] = await api.batchCall([
    { target: GOLD_VAULT, abi: 'address:oracle' },
    { target: GOLD_VAULT, abi: 'address:siloFactory' },
    { target: GOLD_VAULT, abi: 'address:stabilityPool' },
  ])
  const tokens = await api.call({ target: oracle, abi: 'address[]:getSupportedTokens' })

  // Vault collateral sits in silos, a growing list per token.
  const counts = await api.multiCall({
    target: siloFactory,
    abi: 'function getSiloCount(address token) view returns (uint256)',
    calls: tokens,
  })
  const siloCalls = []
  tokens.forEach((token, i) => {
    for (let index = 0; index < Number(counts[i]); index++) siloCalls.push({ token, params: [token, index] })
  })
  const silos = await api.multiCall({
    target: siloFactory,
    abi: 'function getSilo(address token, uint256 index) view returns (address)',
    calls: siloCalls.map(({ params }) => ({ params })),
  })

  const tokensAndOwners = siloCalls.map(({ token }, i) => [token, silos[i]])
  for (const token of tokens) tokensAndOwners.push([token, stabilityPool])

  return api.sumTokens({ tokensAndOwners })
}

module.exports = {
  methodology:
    'Tokenized gold (PAXG, and XAUT once activated) posted as vault collateral in the protocol silos, plus gold seized by the stability pool that depositors have not yet claimed. Protocol-owned gold in the Gold Stability Reserve and the surplus buffer is not counted. GSUSD itself is not counted.',
  start: '2026-11-27',
  ethereum: { tvl },
}
