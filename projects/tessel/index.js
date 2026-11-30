const ADDRESSES = require('../helper/coreAssets.json')

// TesselHub deploys and registers every pool: bin pools (tokenX/tokenY) and range pools (token0/token1) hold their own reserves.
const HUB = '0x75F5CcF1891167a96f338A850E3D92DeB766f38c'
// TesselHub.Kind enum values.
const KIND_BIN = 1
const KIND_RANGE = 2
// Private withdraw: fixed-amount USDG pools (10, 100 and 1,000 USDG deposits).
const SHIELDED_POOLS = [
  '0xfd4F5caDEa8318370a9e3c7118a121EE06e7d994',
  '0xcB66209a2F3078CBc1498d21DCD599581EdB9637',
  '0xd3537374eDdAA4f724aA1614f2a1F46677312C3A',
]
// Dark Pool (TesselPrivateLP) v1 (paused) and v2 allow only USDG and WETH.
// Positions it opens sit in hub pools (counted there) or in Uniswap v3 pools (Uniswap TVL).
const DARK_POOLS = ['0x9B14c7BE025329924c0B8874ace64d7deB9e13a3', '0xD41F68CB682057Bd87111C8e3E6aEC6B0AF9066E']

async function poolTokens(api, pools, abiA, abiB) {
  const tokensA = await api.multiCall({ abi: abiA, calls: pools })
  const tokensB = await api.multiCall({ abi: abiB, calls: pools })
  return pools.flatMap((pool, i) => [[tokensA[i], pool], [tokensB[i], pool]])
}

async function tvl(api) {
  const pools = await api.fetchList({ lengthAbi: 'uint256:poolCount', itemAbi: 'function allPools(uint256) view returns (address)', target: HUB })
  const kinds = (await api.multiCall({ target: HUB, abi: 'function poolKind(address) view returns (uint8)', calls: pools })).map(Number)
  const binPools = pools.filter((_, i) => kinds[i] === KIND_BIN)
  const rangePools = pools.filter((_, i) => kinds[i] === KIND_RANGE)
  if (binPools.length + rangePools.length !== pools.length) throw new Error('tessel: hub pool of unknown kind')

  const tokensAndOwners = [
    ...(await poolTokens(api, binPools, 'address:tokenX', 'address:tokenY')),
    ...(await poolTokens(api, rangePools, 'address:token0', 'address:token1')),
  ]
  SHIELDED_POOLS.forEach((pool) => tokensAndOwners.push([ADDRESSES.robinhood.USDG, pool]))
  DARK_POOLS.forEach((pool) => tokensAndOwners.push([ADDRESSES.robinhood.USDG, pool], [ADDRESSES.robinhood.WETH, pool]))
  return api.sumTokens({ tokensAndOwners })
}

module.exports = {
  methodology:
    'Counts the token balances of every bin and range pool registered in TesselHub, the USDG held by the Private withdraw pools and the USDG and WETH held by the Dark Pool. Dark Pool positions in Tessel pools are counted once, in the pool, and its Uniswap v3 positions are left to Uniswap.',
  start: '2026-11-25',
  robinhood: { tvl },
}
