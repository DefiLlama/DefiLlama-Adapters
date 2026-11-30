const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokens2, unwrapSlipstreamNFT } = require('../helper/unwrapLPs')

const META_VAULTS = [
  '0x36662a82b9EB4217BD5E10e1899822b59Df4dA75', // zlpETHBTC
  '0x7AFB6443859Db39E42139657B30846089097016b', // zlpUSDC
]

const CORE_VAULTS = [
  '0xCa9381F7603A416CDe61440ef4b184e7d1f1c3cA', // zlpCORE-EB-1   (WETH/cbBTC CL1)
  '0x9EdD724e9B412ea6f522F4Dec8A93f9111763033', // zlpCORE-EB-10  (WETH/cbBTC CL10)
  '0xC02e2cF26E5E04C10A6CbA5aa5fB53a613294E99', // zlpCORE-EU-50  (WETH/USDC CL50)
  '0x81Af5b60616fD80023AE16234d7457d79bCbf470', // zlpCORE-EU-100 (WETH/USDC CL100)
  '0x3C048138eAA7BdA7DF130b424f831A1b7116D3CA', // zlpCORE-BU-50  (cbBTC/USDC CL50)
  '0x2599Cc223cF7e7Ef9D45Cce5a426e22B9f3e0CBe', // zlpCORE-BU-100 (cbBTC/USDC CL100)
]

// Aerodrome Slipstream position manager the core vaults' gauges use
const SLIPSTREAM_NFT = '0x4857DB576eE0e45F10525eC59527BfD10beeC60b'

const TOKENS = [ADDRESSES.base.WETH, ADDRESSES.base.USDC, ADDRESSES.base.cbBTC]

async function tvl(api) {
  // each core vault stakes its Slipstream position in the pool's gauge
  const gauges = await api.multiCall({ abi: 'address:GAUGE', calls: CORE_VAULTS })
  const stakedIds = await api.multiCall({
    abi: 'function stakedValues(address) view returns (uint256[])',
    calls: CORE_VAULTS.map((vault, i) => ({ target: gauges[i], params: vault })),
  })
  await unwrapSlipstreamNFT({ api, positionIds: stakedIds.flat(), nftAddress: SLIPSTREAM_NFT })

  // idle balances held by the core vaults and the meta vaults
  return sumTokens2({ api, owners: [...CORE_VAULTS, ...META_VAULTS], tokens: TOKENS })
}

module.exports = {
  methodology: 'Counts the WETH, cbBTC and USDC in the Aerodrome Slipstream positions that the ZLP core vaults stake in their gauges, plus idle balances held by the core vaults and the two meta vaults. Meta vault holdings of core vault shares are not counted a second time.',
  doublecounted: true,
  start: '2026-11-27',
  base: { tvl },
}
