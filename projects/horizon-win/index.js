const { staking } = require('../helper/staking')

// Horizon on Ethereum: automated liquidity vaults on Uniswap V3, created by one factory.
const VAULT_FACTORY = '0x69D33048C678bfBcb03095d57947933d1f19bC3f'
const HORIZON = '0x1d3D7EeF805Eb51B6B6cBE146E3c1F3dE6F590c3'
const VE_HORIZON = '0xFf7fb2E0940f8c5C8E8716bA85FDd6f907184D4c'

// Every vault the factory created, with the two tokens it holds. Vaults paired with HORIZON count as pool2.
async function vaultBalances(api, horizonPaired) {
  const vaults = await api.fetchList({ lengthAbi: 'uint256:allVaultsLength', itemAbi: 'function allVaults(uint256) view returns (address)', target: VAULT_FACTORY })
  const [token0s, token1s, totals] = await Promise.all([
    api.multiCall({ abi: 'address:token0', calls: vaults }),
    api.multiCall({ abi: 'address:token1', calls: vaults }),
    api.multiCall({ abi: 'function getTotalAmounts() view returns (uint256 amount0, uint256 amount1)', calls: vaults, permitFailure: true }),
  ])
  const hz = HORIZON.toLowerCase()
  vaults.forEach((_, i) => {
    if (!totals[i]) return
    const paired = token0s[i].toLowerCase() === hz || token1s[i].toLowerCase() === hz
    if (paired !== horizonPaired) return
    api.add(token0s[i], totals[i].amount0)
    api.add(token1s[i], totals[i].amount1)
  })
}

module.exports = {
  methodology: 'TVL is the tokens held by every Horizon liquidity vault (read from the vault factory), in their Uniswap V3 positions and idle. Vaults paired with HORIZON are counted as pool2. HORIZON locked in veHORIZON is counted as staking; permanently burned locks hold no HORIZON and are not counted.',
  start: '2026-11-08',
  ethereum: {
    tvl: (api) => vaultBalances(api, false),
    pool2: (api) => vaultBalances(api, true),
    staking: staking(VE_HORIZON, HORIZON),
  },
}
