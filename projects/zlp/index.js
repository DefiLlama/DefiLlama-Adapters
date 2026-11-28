// Drop directly into: DefiLlama-Adapters/projects/zlp/index.js
// Test locally via:   node test.js projects/zlp/index.js

const ADDRESSES = require('../helper/coreAssets.json')

// Canonical Base Mainnet (Chain ID 8453) ZLP v4 deployment (block 63,020,811)
const ETHBTC_META_VAULT = '0x36662a82b9EB4217BD5E10e1899822b59Df4dA75' // zlpETHBTC (2 pools + 50/50 Spot Bunker)
const USDC_META_VAULT = '0x7AFB6443859Db39E42139657B30846089097016b'   // zlpUSDC   (4 pools + 100% USDC Shelter)

const CORE_VAULTS = [
  '0xCa9381F7603A416CDe61440ef4b184e7d1f1c3cA', // zlpCORE-EB-1   (WETH/cbBTC CL1 ±1%)
  '0x9EdD724e9B412ea6f522F4Dec8A93f9111763033', // zlpCORE-EB-10  (WETH/cbBTC CL10 ±1%)
  '0xC02e2cF26E5E04C10A6CbA5aa5fB53a613294E99', // zlpCORE-EU-50  (WETH/USDC CL50 ±2%)
  '0x81Af5b60616fD80023AE16234d7457d79bCbf470', // zlpCORE-EU-100 (WETH/USDC CL100 ±2%)
  '0x3C048138eAA7BdA7DF130b424f831A1b7116D3CA', // zlpCORE-BU-50  (cbBTC/USDC CL50 ±2%)
  '0x2599Cc223cF7e7Ef9D45Cce5a426e22B9f3e0CBe', // zlpCORE-BU-100 (cbBTC/USDC CL100 ±2%)
]

const WETH = ADDRESSES.base.WETH
const USDC = ADDRESSES.base.USDC
const CBBTC = '0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf'

async function tvl(api) {
  // 1. Active concentrated liquidity across all 6 immutable CoreVaultV4 vaults.
  //    Each CoreVaultV4 holds the active Slipstream NFTs + vault-level idle for both
  //    MetaVaultV4 allocations and any direct LP deposits, preventing Meta <-> Core
  //    or Morpho Blue collateral double-counting.
  const [token0s, token1s, underlyings] = await Promise.all([
    api.multiCall({ abi: 'address:TOKEN0', calls: CORE_VAULTS }),
    api.multiCall({ abi: 'address:TOKEN1', calls: CORE_VAULTS }),
    api.multiCall({
      abi: 'function totalUnderlying() view returns (uint256 total0, uint256 total1)',
      calls: CORE_VAULTS,
    }),
  ])

  for (let i = 0; i < CORE_VAULTS.length; i++) {
    api.add(token0s[i], underlyings[i].total0)
    api.add(token1s[i], underlyings[i].total1)
  }

  // 2. Built-In Idle Bunker & post-rotation residual ledgers held directly inside
  //    the two MetaVaultV4 contracts (disjoint from CoreVaultV4.totalUnderlying();
  //    explicit internal ledgers are used so unsolicited token donations are excluded).
  const [
    bunkerWeth,
    bunkerBtc,
    ebResWeth,
    ebResBtc,
    bunkerUsdc,
    usdcResUsdc,
    usdcResWeth,
    usdcResBtc,
  ] = await Promise.all([
    api.call({ abi: 'uint256:bunkerWeth', target: ETHBTC_META_VAULT }),
    api.call({ abi: 'uint256:bunkerBtc', target: ETHBTC_META_VAULT }),
    api.call({ abi: 'uint256:residualWeth', target: ETHBTC_META_VAULT }),
    api.call({ abi: 'uint256:residualBtc', target: ETHBTC_META_VAULT }),
    api.call({ abi: 'uint256:bunkerUsdc', target: USDC_META_VAULT }),
    api.call({ abi: 'uint256:residualUsdc', target: USDC_META_VAULT }),
    api.call({ abi: 'uint256:residualWeth', target: USDC_META_VAULT }),
    api.call({ abi: 'uint256:residualBtc', target: USDC_META_VAULT }),
  ])

  api.add(WETH, bunkerWeth)
  api.add(CBBTC, bunkerBtc)
  api.add(WETH, ebResWeth)
  api.add(CBBTC, ebResBtc)

  api.add(USDC, bunkerUsdc)
  api.add(USDC, usdcResUsdc)
  api.add(WETH, usdcResWeth)
  api.add(CBBTC, usdcResBtc)
}

module.exports = {
  methodology:
    'TVL sums all underlying WETH, cbBTC, and USDC deployed across ZLP v4 immutable Aerodrome Slipstream CoreVaultV4 pools (totalUnderlying) plus native spot assets sheltered inside the EthBtcMetaVaultV4 (50/50 WETH+cbBTC) and UsdcMetaVaultV4 (100% USDC) Built-In Idle Bunkers. Vault shares supplied as collateral on Morpho Blue are not double-counted.',
  doublecounted: true,
  start: '2026-11-27',
  base: {
    tvl,
  },
}
