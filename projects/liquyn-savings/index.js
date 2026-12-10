const ADDRESSES = require('../helper/coreAssets.json')

const USDC = ADDRESSES.hyperliquid.USDC
// lqUSDC takes USDC deposits, keeps some idle, parks some in an idle adapter and lends the rest into Liquyn's fixed-term pools.
// sLqUSDC (0xd5fbB7fb32EaB268c085b1f050712D7B68976Ca3) only holds lqUSDC, so it is not counted again.
const LQUSDC = '0x05D1637d8d6DA8F2231eb4DFCca81baE802E52FC'

async function getPools(api) {
  const poolCount = await api.call({ target: LQUSDC, abi: 'uint256:poolCount' })
  return api.multiCall({ target: LQUSDC, abi: 'function pools(uint256) view returns (address)', calls: [...Array(Number(poolCount)).keys()] })
}

async function tvl(api) {
  const [adapter, pools] = await Promise.all([api.call({ target: LQUSDC, abi: 'address:idleAdapter' }), getPools(api)])
  if (adapter !== ADDRESSES.null) api.add(USDC, await api.call({ target: adapter, abi: 'uint256:totalAssets' }))
  // USDC held by lqUSDC itself and the unlent USDC in each term pool
  return api.sumTokens({ owners: [LQUSDC, ...pools], tokens: [USDC] })
}

async function borrowed(api) {
  const pools = await getPools(api)
  const lent = await api.multiCall({ abi: 'function lenderAssetsOf(address) view returns (uint256)', calls: pools.map(p => ({ target: p, params: [LQUSDC] })) })
  const cash = await api.multiCall({ abi: 'erc20:balanceOf', calls: pools.map(p => ({ target: USDC, params: [p] })) })
  lent.forEach((v, i) => {
    const out = BigInt(v) - BigInt(cash[i])
    if (out > 0n) api.add(USDC, out.toString())
  })
}

module.exports = {
  methodology: 'TVL is the USDC held by lqUSDC, by its idle adapter and, unlent, by the fixed-term pools lqUSDC lends into. USDC lent out to borrowers is reported as borrowed. sLqUSDC only holds lqUSDC and is not counted again.',
  hyperliquid: { tvl, borrowed },
}
