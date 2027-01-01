const ADDRESSES = require('../helper/coreAssets.json')

// QOM Stake, StQOMX v2 on QOM Chain (chain ID 33303).
const STQOMX = '0xB81D73C9F3B25c2807De43CB7B74f087bF1FDce3'
const DEPLOYMENT_BLOCK = 662966

async function tvl(api) {
  if (api.block && Number(api.block) < DEPLOYMENT_BLOCK) return {}
  // Most native QOMX is delegated to validators, so the contract's own balance is not TVL.
  // totalAssets() returns totalPooledQomx(), the QOMX backing outstanding stQOMX.
  // withdrawalReserve() holds unclaimed withdrawals; these two buckets do not overlap.
  const [active, withdrawing] = await Promise.all([
    api.call({ target: STQOMX, abi: 'uint256:totalAssets' }),
    api.call({ target: STQOMX, abi: 'uint256:withdrawalReserve' }),
  ])
  api.add(ADDRESSES.qom_chain.QOMX, (BigInt(active) + BigInt(withdrawing)).toString())
  return api.getBalances()
}

module.exports = {
  doublecounted: true,
  start: '2026-12-28',
  methodology: 'Native QOMX backing outstanding stQOMX on QOM Stake, plus QOMX reserved for withdrawals that have not yet been claimed. The underlying QOMX is priced through the QOMX token on QOM Chain. stQOMX receipt tokens are not counted again.',
  qom_chain: { tvl },
}
