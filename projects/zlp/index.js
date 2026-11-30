const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokens2, unwrapSlipstreamNFT, unwrapUniswapV3NFT } = require('../helper/unwrapLPs')

const V4_META_VAULTS = [
  '0x36662a82b9EB4217BD5E10e1899822b59Df4dA75', // zlpETHBTC v4
  '0x7AFB6443859Db39E42139657B30846089097016b', // zlpUSDC v4
]

const V5_USDC_META = '0xA6145ff995FCaf6112D053255Bf8B3F278750FEC'   // zlpUSDC v5
const V5_ETHBTC_META = '0x9d5a9a4d58ef900060D8eb91B5043dAe1F37F780' // zlpETHBTC v5
const META_VAULTS = [...V4_META_VAULTS, V5_USDC_META, V5_ETHBTC_META]

// Deduplicated Aerodrome Slipstream CoreVaults across ZLP v4 & v5
const AERO_CORE_VAULTS = [
  '0xCa9381F7603A416CDe61440ef4b184e7d1f1c3cA', // zlpCORE-EB-1    (WETH/cbBTC CL1)
  '0x9EdD724e9B412ea6f522F4Dec8A93f9111763033', // zlpCORE-EB-10   (WETH/cbBTC CL10)
  '0xC02e2cF26E5E04C10A6CbA5aa5fB53a613294E99', // zlpCORE-EU-50   (WETH/USDC CL50 v4)
  '0x81Af5b60616fD80023AE16234d7457d79bCbf470', // zlpCORE-EU-100  (WETH/USDC CL100)
  '0x3C048138eAA7BdA7DF130b424f831A1b7116D3CA', // zlpCORE-BU-50   (cbBTC/USDC CL50 v4)
  '0x2599Cc223cF7e7Ef9D45Cce5a426e22B9f3e0CBe', // zlpCORE-BU-100  (cbBTC/USDC CL100)
  '0x5c0CBcfB741123756E64a90d6f34A3719EDd7584', // zlpCORE-EU-50-15 (WETH/USDC CL50 v5)
  '0x55352E95973FbB6B2f8aBCf9C91e641AbC9C4c35', // zlpCORE-BU-50-15 (cbBTC/USDC CL50 v5)
]

// ZLP v5 Uniswap v3 CoreVaults
const UNI_CORE_VAULTS = [
  '0xFEA3CcC465692e631b31d8cd6E5Cb414Ce19Ea83', // zlpCORE-UNI-EU30 (UniV3 WETH/USDC 0.30%)
  '0x08a49C48bf81C446B4d534Fc96083cD4F830807e', // zlpCORE-UNI-BU05 (UniV3 cbBTC/USDC 0.05%)
  '0xe6d248C5DB2a509D9ae3C8b1D549779D5404BECa', // zlpCORE-UNI-EB05 (UniV3 WETH/cbBTC 0.05%)
]

// Base position managers
const SLIPSTREAM_NFT = '0x4857DB576eE0e45F10525eC59527BfD10beeC60b'
const UNI_V3_NFT = '0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1'

// Base Aave v3 aTokens used by ZLP v5 MetaVaults in Storm Shelter / Bunker mode
const AAVE_SHELTER_POSITIONS = [
  { aToken: '0x4e65fE4DbA92790696d040ac24Aa414708F5c0AB', owner: V5_USDC_META, underlying: ADDRESSES.base.USDC },
  { aToken: '0xD4a0e0b9149BCee3C920d2E00b5dE09138fd8bb7', owner: V5_ETHBTC_META, underlying: ADDRESSES.base.WETH },
  { aToken: '0xBdb9300b7CDE636d9cD4AFF00f6F009fFBBc8EE6', owner: V5_ETHBTC_META, underlying: ADDRESSES.base.cbBTC },
]

const TOKENS = [ADDRESSES.base.WETH, ADDRESSES.base.USDC, ADDRESSES.base.cbBTC]

async function tvl(api) {
  await api.getBlock()

  // 1. Aerodrome Slipstream staked positions across all v4 & v5 Aero CoreVaults
  const gauges = await api.multiCall({ abi: 'address:GAUGE', calls: AERO_CORE_VAULTS })
  const stakedIds = await api.multiCall({
    abi: 'function stakedValues(address) view returns (uint256[])',
    calls: AERO_CORE_VAULTS.map((vault, i) => ({ target: gauges[i], params: vault })),
  })
  const allStakedIds = stakedIds.flat()
  if (allStakedIds.length) {
    await unwrapSlipstreamNFT({ api, positionIds: allStakedIds, nftAddress: SLIPSTREAM_NFT })
  }

  // 2. Uniswap v3 positions held directly by ZLP v5 UniV3 CoreVaults
  await unwrapUniswapV3NFT({ api, owners: UNI_CORE_VAULTS, nftAddress: UNI_V3_NFT })

  // 3. Aave v3 Storm Shelter balances held by ZLP v5 MetaVaults (1:1 underlying aTokens)
  const aTokenBals = await api.multiCall({
    abi: 'erc20:balanceOf',
    calls: AAVE_SHELTER_POSITIONS.map((p) => ({ target: p.aToken, params: p.owner })),
  })
  AAVE_SHELTER_POSITIONS.forEach((p, i) => {
    api.add(p.underlying, aTokenBals[i])
  })

  // 4. Raw/idle WETH, USDC, and cbBTC balances held by all CoreVaults and MetaVaults
  return sumTokens2({
    api,
    owners: [...AERO_CORE_VAULTS, ...UNI_CORE_VAULTS, ...META_VAULTS],
    tokens: TOKENS,
  })
}

module.exports = {
  methodology: 'Counts WETH, cbBTC, and USDC across ZLP v4 and v5 Aerodrome Slipstream staked positions, ZLP v5 Uniswap v3 positions, ZLP v5 Aave v3 Storm Shelter aToken reserves, and idle token balances held by the core and meta vaults. Meta vault holdings of core vault shares are not counted a second time.',
  doublecounted: true,
  start: '2026-11-27',
  base: { tvl },
}