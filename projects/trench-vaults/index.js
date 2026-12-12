// Trench V3 Vaults: single-sided, auto-compounding concentrated-liquidity vaults (one per pool and range preset)
const FACTORY = '0xD2DC9b5C3Fc2Bd46f42A3C7DB14d97bEB37A46ec'

async function tvl(api) {
  const vaults = await api.call({ target: FACTORY, abi: 'address[]:getVaults' })
  const [token0s, token1s, totals] = await Promise.all([
    api.multiCall({ abi: 'address:token0', calls: vaults }),
    api.multiCall({ abi: 'address:token1', calls: vaults }),
    api.multiCall({ abi: 'function getTotalAmounts() view returns (uint256 total0, uint256 total1)', calls: vaults }),
  ])
  totals.forEach(({ total0, total1 }, i) => {
    api.add(token0s[i], total0)
    api.add(token1s[i], total1)
  })
}

module.exports = {
  doublecounted: true,
  methodology: 'TVL is the tokens held by every Trench V3 vault (in its concentrated-liquidity position plus idle balance), from getTotalAmounts().',
  pulse: { tvl },
}
