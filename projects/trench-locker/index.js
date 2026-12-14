const { sumTokens2 } = require('../helper/unwrapLPs')

const LOCKER = '0x1281e9cCb47a33122E361cd63aeaa7e359f17DcA'
const TRENCH_V3_NFPM = '0x16789442a018Deea7E1cB0017571BC7eC30DC92D'
const lockInfo = 'function %s(uint256 start, uint256 end) view returns ((address token, address factory, uint256 amount)[])'

async function tvl(api) {
  const normal = await api.call({ target: LOCKER, abi: lockInfo.replace('%s', 'getCumulativeNormalTokenLockInfo'), params: [0, 1e9] })
  const lp = await api.call({ target: LOCKER, abi: lockInfo.replace('%s', 'getCumulativeLpTokenLockInfo'), params: [0, 1e9] })
  const tokens = [...normal, ...lp].map((i) => i.token)
  return sumTokens2({ api, owner: LOCKER, tokens, resolveLP: true, uniV3nftsAndOwners: [[TRENCH_V3_NFPM, LOCKER]] })
}

module.exports = {
  doublecounted: true,
  methodology: 'TVL is the tokens, V2 LP tokens (unwrapped) and Trench V3 LP positions locked in the Trench Locker.',
  pulse: { tvl },
}
