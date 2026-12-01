// Norce (https://norceagent.com): a no-code trading agent on Elysium. Every user gets their own vault from Norce's factories:
//  - NorceVaultFactory: one spot vault per user, holding USDC and the listed tokens the agent trades (WHYPE)
//  - NorceLPVaultFactory (one per pool): LP vaults that keep a concentrated-liquidity position in a Ramses V3 pool and rebalance it
// TVL is what sits in those vaults: idle tokens plus the tokens behind each vault's LP position.
// pool2: the HYPE/NORCE Uniswap v4 burn pool, whose hook (NorceBurnHook) owns the protocol's full-range liquidity.
// Contracts: https://github.com/norceagent/norceagent

const { ethers } = require('ethers')

const VAULT_FACTORY = '0x081Bb8b812849760F13e1211E8b49a339432a377'
// One LP vault factory per Ramses V3 pool.
const LP_FACTORIES = [
  '0x25220e0f0658F190c733cc10a558298BD7F1C1BD', // HYPE/USDC
  '0xcA12ef1318F19c46C85c042af086C811c1Dc6f25', // MONTRA/WHYPE
  '0x42838076e39b3F1f56F1DEb9675fE74D14375472', // LiquidV/WHYPE
  '0xFC1Aede609034624C068A9eC977fEe97dF568D4B', // NORCE/WHYPE
]

// HYPE/NORCE Uniswap v4 pool with the burn hook; the hook holds the protocol's full-range position (salt "norce.pol").
const POOL_MANAGER = '0xe2e105d3f7209a9da11f83ccf3e7398a753823f1'
const BURN_HOOK = '0x08912F27ca6676484fC29DF5C2B12C57E70CA044'
const BURN_POOL_ID = '0xd11bc3f8fa08f8f0a4be1f30e7521bfe55691e857db29afe4878000684bd849b'
const NORCE = '0x528bd0520a3e568252653115df608058c6f6aaee'
const WHYPE = '0xbA876237B0F021A6c6D852d6c26E107997cC5E81'
const FULL_RANGE = [-887200, 887200]
const extsloadAbi = 'function extsload(bytes32 slot) view returns (bytes32)'

async function pool2(api) {
  const coder = ethers.AbiCoder.defaultAbiCoder()
  // PoolManager storage (v4-core StateLibrary): pools mapping at slot 6; slot0 at +0, positions mapping at +6.
  const poolSlot = BigInt(ethers.keccak256(coder.encode(['bytes32', 'uint256'], [BURN_POOL_ID, 6])))
  const positionId = ethers.solidityPackedKeccak256(['address', 'int24', 'int24', 'bytes32'], [BURN_HOOK, ...FULL_RANGE, ethers.id('norce.pol')])
  const positionSlot = ethers.keccak256(coder.encode(['bytes32', 'uint256'], [positionId, poolSlot + 6n]))
  const [slot0, position] = await api.multiCall({ target: POOL_MANAGER, abi: extsloadAbi, calls: [ethers.toBeHex(poolSlot, 32), positionSlot] })
  const sqrtPriceX96 = BigInt(slot0) & ((1n << 160n) - 1n)
  const liquidity = BigInt(position) & ((1n << 128n) - 1n)
  if (!sqrtPriceX96 || !liquidity) return
  // Full range: amount0 = L / sqrtP, amount1 = L * sqrtP (currency0 = native HYPE, currency1 = NORCE).
  const Q96 = 1n << 96n
  api.add(WHYPE, (liquidity * Q96) / sqrtPriceX96)
  api.add(NORCE, (liquidity * sqrtPriceX96) / Q96)
}

async function tvl(api) {
  await api.getBlock() // read spot and LP balances at one block
  // Spot vaults: every token the factory lists, plus USDC.
  const vaults = await api.fetchList({ lengthAbi: 'uint256:vaultCount', itemAbi: 'function allVaults(uint256) view returns (address)', target: VAULT_FACTORY })
  if (vaults.length) {
    const listed = await api.call({ target: VAULT_FACTORY, abi: 'function tokens() view returns ((address token, address feed, uint32 maxStaleness, uint24 feeTier)[])' })
    const stable = await api.call({ target: VAULT_FACTORY, abi: 'address:stable' })
    const tokens = [...listed.map((t) => t.token), stable]
    await api.sumTokens({ owners: vaults, tokens })
  }

  // LP vaults: the amounts behind the position plus what is idle in the vault.
  const counts = await api.multiCall({ calls: LP_FACTORIES, abi: 'uint256:vaultCount' })
  const vaultCalls = LP_FACTORIES
    .map((target, i) => ({ target, count: Number(counts[i]) }))
    .filter((f) => f.count > 0)
    .map((f) => ({ target: f.target, params: [0, f.count] }))
  if (!vaultCalls.length) return
  const lists = await api.multiCall({ abi: 'function vaults(uint256 start, uint256 count) view returns (address[])', calls: vaultCalls })
  const lpVaults = lists.flat()
  if (!lpVaults.length) return
  const token0s = await api.multiCall({ calls: lpVaults, abi: 'address:token0' })
  const token1s = await api.multiCall({ calls: lpVaults, abi: 'address:token1' })
  const positions = await api.multiCall({ calls: lpVaults, abi: 'function positionAmounts() view returns (uint256 amount0, uint256 amount1)' })
  const idles = await api.multiCall({ calls: lpVaults, abi: 'function idle() view returns (uint256 amount0, uint256 amount1)' })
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
  start: '2026-12-01',
  elysium: { tvl, pool2 },
}
