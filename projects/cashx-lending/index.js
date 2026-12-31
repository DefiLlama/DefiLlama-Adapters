const { sumTokens2 } = require('../helper/unwrapLPs')
const { sumUnknownTokens } = require('../helper/unknownTokens')

// CashX Lending (lending.hexbond.org): Aave v3 fork lending pool + rehypothecated V3 farms on PulseChain
const DATA_PROVIDER = '0xD93787B89aB3530Ff6B906f603191dc5D4068Fd8'

// Rehypothecated V3 farms: each farm pools user deposits into one V3 position and mints a share token
const REHYP_FARMS = [
  '0x7BB6814823569AA9A08D51Cf5Cf4b0377265e587', // CXL V3 farms
  '0x6b0bf00C5352E98A2368780D68A509da55f669dC', // HBE V3 farms
]
// V3 position managers: 9mm V3 and LibertySwap V3
const V3_NPMS = ['0xCC05bf158202b4F461Ede8843d76dcd7Bbad07f2', '0x19b1347900840e7a299F339868881750918FAD91']

// GHO-style stability modules: hold the stable deposited to mint cxUSD
const GSMS = [
  ['0xefD766cCb38EaF1dfd701853BFCe31359239F305', '0x3F75547abDFbc484Bc69EbF8f1D42589520F4454'], // DAI
  ['0x15D38573d2feeb82e7ad5187aB8c1D52810B1f07', '0x0f6B8a7a79200af1518dfc3B73a84684879B28cf'], // USDC
]

// Single-stake pools: supply into the lending pool (counted there) and keep an idle buffer
const SSS_POOLS = [
  '0xBBE4606a6059E1D919dC1d6c261d5Aed88C60B9D', // PLS
  '0x1cA5D5079cd8249C89f8c6ffdd89a9ec14D9fF7B', // PLSX
  '0x4ec4CAfc18491e62B89a051AC558DcC00f43b9f3', // INC
  '0x276657398F0Bfc50423a4cc7a1a590E1F90eDd8d', // PRVX
]

// Protocol-minted stables: never counted as TVL or borrowed
const MINTED = [
  '0x85FF20FAa59f7d47fEA7382334F5d3b51A0D4C45', // cxUSD
  '0x8402587B5982e98A9f1324d224134Bdf61b6BB1c', // cxUSD v1
  '0x17d7B337Ba68c8969557BC014f49fFa20390A50a', // hbUSD (old)
]

// [lp, farm] own-token LP farms
const LP_FARMS = [
  ['0x5919c0B3920F236B5c056963431b059230396852', '0x6BCbb5F09e9c5CF3b9C3bCd319686ff85566A88e'], // CXL/WPLS
  ['0x2909aCb61F66B7b7A2F2e471BF74E39864259CB3', '0x3D1d4b7d4b096bE2166cdA93b550352A2292360C'], // CXL/HEX
  ['0xEDC19f4bE1DAaDcDD20cCd7012689d50cbfdb483', '0xaA1856bF4d4ADaD6E8cDCf06ad2377d2C39BbB5D'], // CXL/INC
  ['0xE20C4364391d89f045448322C026E65D99A1C919', '0xd93F6C2f91a7509BE6E8853Cc458bf364F023102'], // CXL/PLSX
  ['0xe1f7b1B5B34d78925473617609d571b2ff9CB5C3', '0x5EB785b8B85c8625a55482664DeDA6727723371F'], // CXL/HBR
  ['0xB924D21095a0751860B7bf1e645BE23F611cA1Aa', '0x68142dF523925bC93eD1E1d541716F8Ac298B9F9'], // CXL/HBRP
  ['0x8ab2C6daAC05a24E7598b4E9b8B38fEC0e2d40cd', '0xb0A463511E8D28b593E6f57b9FE5b0750F8D2fa0'], // CXL/HBMC
  ['0x4e7064F949423Dd0B003b4f3b66E992aa17C76D9', '0xe7a51b981357915c17B696D84c24C4b23De46717'], // CXL/HBBR
  ['0xA4E783EACAE268b87C01c8743571b220e6dd0187', '0x57e59E01c28C6069aBb459baF89cBF4B2f22D437'], // HBE/WPLS
  ['0x42cF12C61D737C8dd6Fe36fDab28f6b9261bd29f', '0xe1d0aFb090B8e8E0A55Fd70f405fD2E87716ec96'], // HBE/HEX
  ['0x6530C6D97b9789eB1390A3D4493499a052DA97E0', '0x6C2d3dE60589428229e80Ffa71277C38b2811F5c'], // HBE/INC
  ['0xDf86AC8C34C06fDbA66625c71341b6429B9a2B89', '0x637Ade6Cb041a8994e710a1Ef72135F5F8A1dd9A'], // HBE/PLSX
  ['0xA2946938b79CE15FEEdb7a08b2AB97Deefa072E4', '0x63c310d252AEF8c93518fB3E0F9024adA2F3767C'], // HBE/eHEX
  ['0x4a01d3D2A620027B96F8d3c1aa24568201CCDF43', '0x1f58C70bE3A6D6567DbE004135B747D5D242F3DA'], // HBE/PRVX
]
const PRICE_LPS = ['0x5919c0B3920F236B5c056963431b059230396852', '0xA4E783EACAE268b87C01c8743571b220e6dd0187'] // CXL/WPLS, HBE/WPLS

const abi = {
  getAllReservesTokens: 'function getAllReservesTokens() view returns (tuple(string symbol, address tokenAddress)[])',
  getReserveTokensAddresses: 'function getReserveTokensAddresses(address asset) view returns (address aTokenAddress, address stableDebtTokenAddress, address variableDebtTokenAddress)',
  farmCount: 'function farmCount() view returns (uint256)',
  farmTokens: 'function farmTokens(uint256 fid) view returns (address share, address tokenA, address tokenB)',
  asset: 'function asset() view returns (address)',
}

// Lending reserves, minus the protocol's minted stables and the V3 farm shares used as
// collateral (their underlying V3 positions are counted once, from the farms).
async function getReserves(api) {
  const shares = []
  for (const farm of REHYP_FARMS) {
    const count = await api.call({ target: farm, abi: abi.farmCount })
    const tokens = await api.multiCall({ target: farm, abi: abi.farmTokens, calls: Array.from({ length: Number(count) }, (_, i) => i) })
    tokens.forEach((t) => shares.push(t.share.toLowerCase()))
  }
  const skip = new Set([...shares, ...MINTED.map((t) => t.toLowerCase())])
  const reserves = (await api.call({ target: DATA_PROVIDER, abi: abi.getAllReservesTokens }))
    .map((r) => r.tokenAddress)
    .filter((t) => !skip.has(t.toLowerCase()))
  const addrs = await api.multiCall({ target: DATA_PROVIDER, abi: abi.getReserveTokensAddresses, calls: reserves })
  return reserves.map((token, i) => ({ token, aToken: addrs[i].aTokenAddress, debt: addrs[i].variableDebtTokenAddress }))
}

async function tvl(api) {
  const reserves = await getReserves(api)
  const sssAssets = await api.multiCall({ abi: abi.asset, calls: SSS_POOLS })
  return sumTokens2({
    api,
    tokensAndOwners: [
      ...reserves.map((r) => [r.token, r.aToken]),
      ...GSMS,
      ...SSS_POOLS.map((pool, i) => [sssAssets[i], pool]),
    ],
    owners: REHYP_FARMS,
    resolveUniV3: true,
    uniV3ExtraConfig: { nftAddress: V3_NPMS },
    blacklistedTokens: MINTED,
  })
}

async function borrowed(api) {
  const reserves = await getReserves(api)
  const supplies = await api.multiCall({ abi: 'erc20:totalSupply', calls: reserves.map((r) => r.debt) })
  reserves.forEach((r, i) => api.add(r.token, supplies[i]))
}

async function pool2(api) {
  return sumUnknownTokens({ api, tokensAndOwners: LP_FARMS, lps: PRICE_LPS, useDefaultCoreAssets: true, resolveLP: true })
}

module.exports = {
  doublecounted: true, // Rehypothecated V3 farm positions are deposited in 9mm V3
  methodology:
    'TVL counts the assets supplied to the CashX lending pool (Aave v3 fork), the 9mm V3 and LibertySwap V3 positions of the rehypothecated CXL and HBE farms, the DAI and USDC held by the cxUSD stability modules, and the idle buffer of the single-stake pools. The protocol-minted cxUSD and the farm shares used as collateral are excluded to avoid double counting. Borrowed counts variable debt per reserve. Pool2 counts CXL and HBE LP staked in the LP farms.',
  pulse: {
    tvl,
    borrowed,
    pool2,
  },
}
