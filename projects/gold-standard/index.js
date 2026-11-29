// Gold Standard Protocol: GSUSD, a stablecoin minted against tokenized gold.
// File for DefiLlama-Adapters at projects/gold-standard/index.js

const ORACLE = '0x143BC7D142A64ed2dD3465078cc3F8d0868C1E2a'
const SILO_FACTORY = '0x455BE3ee69C001088Ab2A51bf5A70081574e8699'
const STABILITY_RESERVE = '0x506297A1d0Bbca1cf2Ad0B2AeE2896f922C71387'
const SURPLUS_BUFFER = '0x6AeCb57061f93c35cDc03Da94fCBaB8b9A9DD108'
const STABILITY_POOL = '0x3321892E1c6bA9cccC5eCF68663BCfbb9233DC71'

async function tvl(api) {
  const tokens = await api.call({ target: ORACLE, abi: 'address[]:getSupportedTokens' })

  // Vault collateral sits in silos, a growing list per token.
  const counts = await api.multiCall({
    target: SILO_FACTORY,
    abi: 'function getSiloCount(address token) view returns (uint256)',
    calls: tokens,
  })
  const siloCalls = []
  tokens.forEach((token, i) => {
    for (let index = 0; index < Number(counts[i]); index++) siloCalls.push({ token, params: [token, index] })
  })
  const silos = await api.multiCall({
    target: SILO_FACTORY,
    abi: 'function getSilo(address token, uint256 index) view returns (address)',
    calls: siloCalls.map(({ params }) => ({ params })),
  })

  const tokensAndOwners = siloCalls.map(({ token }, i) => [token, silos[i]])
  for (const token of tokens)
    for (const owner of [STABILITY_RESERVE, SURPLUS_BUFFER, STABILITY_POOL]) tokensAndOwners.push([token, owner])

  return api.sumTokens({ tokensAndOwners })
}

module.exports = {
  methodology:
    'Tokenized gold (PAXG, and XAUT once activated) held by the protocol: vault collateral in its silos, the Gold Stability Reserve, the surplus buffer, and gold seized by the stability pool that depositors have not yet claimed. GSUSD itself is not counted.',
  start: '2026-11-27',
  ethereum: { tvl },
}
