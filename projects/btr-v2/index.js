const FACTORY = '0xbbbbbbb16b9B5Fa94AD8CD35e696bEA55DB9C8B0'

async function tvl(api) {
  const pools = await api.fetchList({ lengthAbi: 'getOfficialPoolsCount', itemAbi: 'officialPools', target: FACTORY })
  const tokens = await api.multiCall({ target: FACTORY, abi: 'function getPoolTokens(address pool) view returns (address[])', calls: pools })
  await api.sumTokens({ ownerTokens: pools.map((pool, i) => [tokens[i], pool]) })
  // liquidity a leg's yield hook placed in external venues belongs to the pool's LPs: count the hook NAV
  const legs = pools.flatMap((pool, i) => tokens[i].map(token => ({ pool, token })))
  const hooks = await api.multiCall({ abi: 'function getAssetHook(address) view returns (address target, uint32 flags, uint32 lastCreditAt, uint32 creditBookCode)', calls: legs.map(l => ({ target: l.pool, params: [l.token] })) })
  const live = legs.map((l, i) => ({ ...l, hook: hooks[i].target })).filter(l => +l.hook)
  const nav = await api.multiCall({ abi: 'uint256:navAssets', calls: live.map(l => l.hook) })
  live.forEach((l, i) => api.add(l.token, nav[i]))
}

module.exports = {
  doublecounted: true,
  methodology: "Sums the token balances held by every official BTR V2 pool listed by the PoolFactory, plus the liquidity each asset's yield hook has deposited in external lending markets or vaults (Aave v3, Euler v2, Pendle, Curvance and other allowlisted venues) on the pool's behalf, valued at the hook's reported NAV. That liquidity is also counted in those venues' TVL.",
  start: '2026-11-12',
  hallmarks: [['2026-11-12', 'V2 launch'], ['2026-12-30', 'V2.3 upgrade']],
  monad: { tvl },
}
