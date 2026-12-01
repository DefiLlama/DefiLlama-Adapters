// Norce (https://norceagent.com): a no-code trading agent on Elysium. Every user gets their own vault from Norce's factories:
//  - NorceVaultFactory: one spot vault per user, holding USDC and the listed tokens the agent trades (WHYPE)
//  - NorceLPVaultFactory: LP vaults that keep a concentrated-liquidity position in a Ramses V3 pool and rebalance it
// TVL is what sits in those vaults: idle tokens plus the tokens behind each vault's LP position.
// Contracts: https://github.com/norceagent/norceagent

const VAULT_FACTORY = '0x081Bb8b812849760F13e1211E8b49a339432a377'
const LP_FACTORY = '0x25220e0f0658F190c733cc10a558298BD7F1C1BD'

async function tvl(api) {
  // Spot vaults: every token the factory lists, plus USDC.
  const vaults = await api.fetchList({ lengthAbi: 'uint256:vaultCount', itemAbi: 'function allVaults(uint256) view returns (address)', target: VAULT_FACTORY })
  if (vaults.length) {
    const listed = await api.call({ target: VAULT_FACTORY, abi: 'function tokens() view returns ((address token, address feed, uint32 maxStaleness, uint24 feeTier)[])' })
    const stable = await api.call({ target: VAULT_FACTORY, abi: 'address:stable' })
    const tokens = [...listed.map((t) => t.token), stable]
    await api.sumTokens({ owners: vaults, tokens })
  }

  // LP vaults: the amounts behind the position plus what is idle in the vault.
  const count = await api.call({ target: LP_FACTORY, abi: 'uint256:vaultCount' })
  if (+count === 0) return
  const lpVaults = await api.call({ target: LP_FACTORY, abi: 'function vaults(uint256 start, uint256 count) view returns (address[])', params: [0, count] })
  const [token0s, token1s, positions, idles] = await Promise.all([
    api.multiCall({ calls: lpVaults, abi: 'address:token0' }),
    api.multiCall({ calls: lpVaults, abi: 'address:token1' }),
    api.multiCall({ calls: lpVaults, abi: 'function positionAmounts() view returns (uint256 amount0, uint256 amount1)' }),
    api.multiCall({ calls: lpVaults, abi: 'function idle() view returns (uint256 amount0, uint256 amount1)' }),
  ])
  lpVaults.forEach((_, i) => {
    api.add(token0s[i], BigInt(positions[i].amount0) + BigInt(idles[i].amount0))
    api.add(token1s[i], BigInt(positions[i].amount1) + BigInt(idles[i].amount1))
  })
}

module.exports = {
  methodology:
    'TVL is the USDC and tokens held in each user\'s Norce spot vault, plus the tokens behind each Norce LP vault\'s Ramses V3 ' +
    'position and what the LP vault holds idle. Perps that Norce agents trade in users\' own Hyperliquid accounts are not counted.',
  doublecounted: true,
  start: '2026-11-29',
  elysium: { tvl },
}
