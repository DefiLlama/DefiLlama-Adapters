const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokens2 } = require('../helper/unwrapLPs')
const { getLogs } = require('../helper/cache/getLogs')

// TesselHub registers every bin pool (tokenX/tokenY) and range pool (token0/token1); each pool holds its own reserves.
const HUB = '0x75F5CcF1891167a96f338A850E3D92DeB766f38c'
// Private withdraw: fixed-amount USDG pools (10, 100 and 1,000 USDG deposits).
const SHIELDED_POOLS = [
  '0xfd4F5caDEa8318370a9e3c7118a121EE06e7d994',
  '0xcB66209a2F3078CBc1498d21DCD599581EdB9637',
  '0xd3537374eDdAA4f724aA1614f2a1F46677312C3A',
]
// Dark Pool (TesselPrivateLP): private balances in USDG and WETH. v1 is being retired; v2 is live and can also open
// Uniswap v3 positions, each held by its own vault. Positions in Tessel pools sit in hub pools and are counted there.
const DARK_POOL_V1 = '0x9B14c7BE025329924c0B8874ace64d7deB9e13a3'
const DARK_POOL_V2 = { address: '0xD41F68CB682057Bd87111C8e3E6aEC6B0AF9066E', fromBlock: 125151130 }
const UNI_V3_POSITION_MANAGER = '0x73991a25C818Bf1f1128dEAaB1492D45638DE0D3'

async function tvl(api) {
  const pools = await api.fetchList({ lengthAbi: 'uint256:poolCount', itemAbi: 'function allPools(uint256) view returns (address)', target: HUB })
  const [tokenX, tokenY, token0, token1] = await Promise.all(
    ['address:tokenX', 'address:tokenY', 'address:token0', 'address:token1'].map((abi) => api.multiCall({ abi, calls: pools, permitFailure: true }))
  )
  const tokensAndOwners = []
  pools.forEach((pool, i) => {
    const a = tokenX[i] ?? token0[i]
    const b = tokenY[i] ?? token1[i]
    if (a) tokensAndOwners.push([a, pool])
    if (b) tokensAndOwners.push([b, pool])
  })
  SHIELDED_POOLS.forEach((pool) => tokensAndOwners.push([ADDRESSES.robinhood.USDG, pool]))
  for (const dp of [DARK_POOL_V1, DARK_POOL_V2.address]) tokensAndOwners.push([ADDRESSES.robinhood.USDG, dp], [ADDRESSES.robinhood.WETH, dp])

  // Vaults of the v2 Dark Pool that hold a Uniswap v3 position (closed ones hold nothing and add 0).
  const opened = await getLogs({
    api,
    target: DARK_POOL_V2.address,
    fromBlock: DARK_POOL_V2.fromBlock,
    eventAbi: 'event PositionOpened(address indexed vault, address indexed pool)',
    onlyArgs: true,
  })
  const uniVaults = opened.filter((l) => l.pool.toLowerCase() === UNI_V3_POSITION_MANAGER.toLowerCase()).map((l) => l.vault)

  return sumTokens2({ api, tokensAndOwners, owners: uniVaults, resolveUniV3: uniVaults.length > 0 })
}

module.exports = {
  methodology:
    'TVL is the token balance of every bin and range pool registered in TesselHub, plus USDG held by the Private withdraw pools, USDG and WETH held by the Dark Pool, and the Uniswap v3 positions its vaults hold.',
  start: '2026-11-25',
  robinhood: { tvl },
}
