const sdk = require('@defillama/sdk')
const ADDRESSES = require('../helper/coreAssets.json')
const { treasuryExports, nullAddress } = require('../helper/treasury')
const { toAssetsDown, toAssetsUp } = require('../helper/morpoho')

// Reserve addresses published on alef.money. The EVM address is a Safe used on both chains.
const SAFE = '0xfB6b384a64BA407Ee964DF70bf48A6Ef993B1Fd4'
const TRON_WALLET = 'TFMDSKrH2FJx3pdGACb5oHoKPJRzaH8dKv'

// Lending venues read by the "Full Financial Audit (state)" program on alef.money:
// collateral posted is added and debt is subtracted, so tvl is the reserve's net value
const AAVE_V4_HUBS = [
  '0xCca852Bc40e560adC3b1Cc58CA5b55638ce826c9', // Core Hub
  '0x06002e9c4412CB7814a791eA3666D905871E536A', // Plus Hub
  '0x943827DCA022D0F354a8a8c332dA1e5Eb9f9F931', // Prime Hub
]
const MORPHO_BLUE = '0xBBBBBbbBBb9cC5e90e3b3Af64bdAF62C37EEFFCb'
const MORPHO_MARKETS = [
  '0xeea9a2431eba248f1cc4d8d3d2a34b31cbf4884ecc602f9270372f892a2ba185', // PAXG collateral / PYUSD loan
]
const EULER_VAULTS = [
  '0x8f68128438c1101550bf478bbe8f8c80749eb794', // eSLVon-1
  '0xf4940cde23c164f8ca8d536f3567337349b3208f', // eUSDT-11
]
const FLUID_VAULT_RESOLVER = '0xA5C3E16523eeeDDcC34706b0E6bE88b4c6EA95cC'
const JUSTLEND_V2 = 'TDH4dhmVQQNc1ZNudJwWzBcs2h6ahhWrpp' // Morpho Blue fork
const JUSTLEND_V2_MARKETS = [
  '0x6f0d54e85241649488f31cc6816c51f113d8be1df570cd636a553b2885e69dd2', // WTRX collateral / USDT loan
]

const abi = {
  getAssetCount: 'uint256:getAssetCount',
  getSpokeCount: 'function getSpokeCount(uint256) view returns (uint256)',
  getSpokeAddress: 'function getSpokeAddress(uint256, uint256) view returns (address)',
  getReserveCount: 'uint256:getReserveCount',
  getReserve: 'function getReserve(uint256) view returns ((address underlying, address hub, uint16 assetId, uint8 decimals, uint24 dynamicConfigKey, uint24 collateralRisk, uint8 flags))',
  getUserSuppliedAssets: 'function getUserSuppliedAssets(uint256, address) view returns (uint256)',
  getUserTotalDebt: 'function getUserTotalDebt(uint256, address) view returns (uint256)',
  idToMarketParams: 'function idToMarketParams(bytes32) view returns (address loanToken, address collateralToken, address oracle, address irm, uint256 lltv)',
  market: 'function market(bytes32) view returns (uint128 totalSupplyAssets, uint128 totalSupplyShares, uint128 totalBorrowAssets, uint128 totalBorrowShares, uint128 lastUpdate, uint128 fee)',
  position: 'function position(bytes32, address) view returns (uint256 supplyShares, uint128 borrowShares, uint128 collateral)',
  debtOf: 'function debtOf(address) view returns (uint256)',
  convertToAssets: 'function convertToAssets(uint256) view returns (uint256)',
  positionsNftIdOfUser: 'function positionsNftIdOfUser(address) view returns (uint256[])',
  vaultByNftId: 'function vaultByNftId(uint256) view returns (address)',
  positionByNftId: 'function positionByNftId(uint256) view returns ((uint256 nftId, address owner, bool isLiquidated, bool isSupplyPosition, int256 tick, uint256 tickId, uint256 beforeSupply, uint256 beforeBorrow, uint256 beforeDustBorrow, uint256 supply, uint256 borrow, uint256 dustBorrow))',
  fluidT1Constants: 'function constantsView() view returns (address liquidity, address factory, address adminImplementation, address secondaryImplementation, address supplyToken, address borrowToken, uint8 supplyDecimals, uint8 borrowDecimals, uint256 vaultId, bytes32, bytes32, bytes32, bytes32)',
}

// user positions live on the spokes, so walk hub -> spokes -> reserves
async function aaveV4(api) {
  const assetCounts = await api.multiCall({ abi: abi.getAssetCount, calls: AAVE_V4_HUBS })
  const assetCalls = AAVE_V4_HUBS.flatMap((hub, i) => Array.from({ length: assetCounts[i] }, (_, id) => ({ target: hub, params: [id] })))
  const spokeCounts = await api.multiCall({ abi: abi.getSpokeCount, calls: assetCalls })
  const spokeCalls = assetCalls.flatMap(({ target, params }, i) => Array.from({ length: spokeCounts[i] }, (_, j) => ({ target, params: [params[0], j] })))
  const spokes = [...new Set(await api.multiCall({ abi: abi.getSpokeAddress, calls: spokeCalls }))]
  // some addresses registered as spokes (e.g. treasury spokes) hold no user reserves
  const reserveCounts = await api.multiCall({ abi: abi.getReserveCount, calls: spokes, permitFailure: true })
  const reserveCalls = spokes.flatMap((spoke, i) => Array.from({ length: reserveCounts[i] || 0 }, (_, id) => ({ target: spoke, params: [id] })))
  const userCalls = reserveCalls.map(({ target, params }) => ({ target, params: [params[0], SAFE] }))
  const [reserves, supplied, debt] = await Promise.all([
    api.multiCall({ abi: abi.getReserve, calls: reserveCalls }),
    api.multiCall({ abi: abi.getUserSuppliedAssets, calls: userCalls }),
    api.multiCall({ abi: abi.getUserTotalDebt, calls: userCalls }),
  ])
  reserves.forEach(({ underlying }, i) => {
    api.add(underlying, supplied[i])
    api.add(underlying, -BigInt(debt[i]))
  })
}

async function morphoMarkets(api, morpho, markets, user) {
  const [params, states, positions] = await Promise.all([
    api.multiCall({ target: morpho, abi: abi.idToMarketParams, calls: markets }),
    api.multiCall({ target: morpho, abi: abi.market, calls: markets }),
    api.multiCall({ target: morpho, abi: abi.position, calls: markets.map((id) => ({ params: [id, user] })) }),
  ])
  positions.forEach((p, i) => {
    const { loanToken, collateralToken } = params[i]
    const { totalSupplyAssets, totalSupplyShares, totalBorrowAssets, totalBorrowShares } = states[i]
    api.add(collateralToken, p.collateral)
    api.add(loanToken, toAssetsDown(p.supplyShares, totalSupplyAssets, totalSupplyShares))
    api.add(loanToken, -toAssetsUp(p.borrowShares, totalBorrowAssets, totalBorrowShares))
  })
}

// Euler positions can sit on any of the Safe's 256 sub-accounts (owner address XOR 0..255)
async function euler(api) {
  const accounts = Array.from({ length: 256 }, (_, i) => '0x' + (BigInt(SAFE) ^ BigInt(i)).toString(16).padStart(40, '0'))
  const assets = await api.multiCall({ abi: 'address:asset', calls: EULER_VAULTS })
  for (const [i, vault] of EULER_VAULTS.entries()) {
    const [shares, debt] = await Promise.all([
      api.multiCall({ target: vault, abi: 'erc20:balanceOf', calls: accounts }),
      api.multiCall({ target: vault, abi: abi.debtOf, calls: accounts }),
    ])
    const totalShares = shares.reduce((a, b) => a + BigInt(b), 0n)
    const totalDebt = debt.reduce((a, b) => a + BigInt(b), 0n)
    if (totalShares) api.add(assets[i], await api.call({ target: vault, abi: abi.convertToAssets, params: [totalShares.toString()] }))
    api.add(assets[i], -totalDebt)
  }
}

// Fluid T1 vault positions are NFTs; the resolver's borrow is already net of dust debt
async function fluid(api) {
  const nftIds = await api.call({ target: FLUID_VAULT_RESOLVER, abi: abi.positionsNftIdOfUser, params: [SAFE] })
  if (!nftIds.length) return
  const [vaults, positions] = await Promise.all([
    api.multiCall({ target: FLUID_VAULT_RESOLVER, abi: abi.vaultByNftId, calls: nftIds }),
    api.multiCall({ target: FLUID_VAULT_RESOLVER, abi: abi.positionByNftId, calls: nftIds }),
  ])
  const constants = await api.multiCall({ abi: abi.fluidT1Constants, calls: vaults })
  const toToken = (t) => t.toLowerCase() === ADDRESSES.GAS_TOKEN_2.toLowerCase() ? nullAddress : t
  positions.forEach((p, i) => {
    api.add(toToken(constants[i].supplyToken), p.supply)
    api.add(toToken(constants[i].borrowToken), -BigInt(p.borrow))
  })
}

const treasury = treasuryExports({
  ethereum: {
    owners: [SAFE],
    tokens: [
      nullAddress,
      ADDRESSES.ethereum.USDC,
      ADDRESSES.ethereum.USDT,
      ADDRESSES.ethereum.WBTC,
      ADDRESSES.ethereum.WETH,
      '0x45804880de22913dafe09f4980848ece6ecbaf78', // PAXG
      '0x68749665ff8d2d112fa859aa293f07a622782f38', // XAUt
      '0x6c3ea9036406852006290770bedfcaba0e23a0e8', // PYUSD
      '0xa45cd7ac9865b9539166ebaf2abc362df4736580', // TQQQon
      '0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf', // cbBTC
      // Aave V3 aTokens
      '0x98C23E9d8f34FEFb1B7BD6a91B7FF122F4e16F5c', // aEthUSDC
      '0x23878914EFE38d27C4D67Ab83ed1b93A74D4086a', // aEthUSDT
      '0x4d5F47FA6A74757f35C14fD3a6Ef8E3C9BC514E8', // aEthWETH
      '0x5Ee5bf7ae06D1Be5997A1A72006FE6C607eC6DE8', // aEthWBTC
      '0x0C0d01AbF3e6aDfcA0989eBbA9d6e85dD58EaB1E', // aEthPYUSD
    ],
  },
  bsc: {
    owners: [SAFE],
    tokens: [
      nullAddress,
      ADDRESSES.bsc.USDT,
      ADDRESSES.bsc.USDC,
      '0x02fca66c1d1afb4e2a7884261eb00f63598a7436', // NVDAB
      '0x5b1910eaad6450e50f816082aa078c41f10c292f', // TSLAB
      '0x7425889fe94f9d693e8daefe88bcced6acfef4c0', // METAB
      '0x3f53de71c126bdabae20f9cd64848d317f6c3238', // GOOGLB
      '0x8b872732b07be325a8803cdb480d9d20b6f8d11b', // SLVon
      // Venus vTokens
      '0xA07c5b74C9B40447a954e1466938b865b6BBea36', // vBNB
      '0xfd5840cd36d94d7229439859c0112a4185bc0255', // vUSDT
      '0xeca88125a5adbe82614ffc12d0db554e2e2867c8', // vUSDC
    ],
  },
  solana: {
    owners: [
      '9W22wgpcSsbcAjoGvGQfcvVUns5q7LMuWNPCnM4eVXse',
      '9JRZdE4rcSUQRDRUTqNrqsFtxm7caT4GfyiNxFJqBHUe',
    ],
    ownTokens: ['FBHd9upXFkeWSwe9qEdcgRLa4Y6uzsLCSawrpfPkQZGg'], // ALEF
  },
  tron: {
    owners: [TRON_WALLET],
    tokens: [nullAddress, ADDRESSES.tron.USDT],
  },
  bitcoin: {
    owners: ['bc1qmqcggscd9mfddzywukrxksrrfamx5mevr5jr40llmf6ggtdmwyeqcaekt4'],
    tokens: [nullAddress],
  },
  ton: {
    owners: ['EQDJ8vy2R0EdEskou7Awf8PX2GXU9j0dLAPrJlNHRrJdlsXy'], // TON and xStock jettons
    tokens: [nullAddress],
  },
})

// wallet balances plus the lending positions on the same chain
function withPositions(walletTvl, ...positions) {
  return async (api) => {
    await walletTvl(api)
    for (const fn of positions) await fn(api)
    return api.getBalances()
  }
}

treasury.ethereum.tvl = withPositions(treasury.ethereum.tvl, aaveV4, (api) => morphoMarkets(api, MORPHO_BLUE, MORPHO_MARKETS, SAFE))
treasury.bsc.tvl = withPositions(treasury.bsc.tvl, euler, fluid)
treasury.tron.tvl = withPositions(treasury.tron.tvl, (api) => morphoMarkets(api, JUSTLEND_V2, JUSTLEND_V2_MARKETS, sdk.tron.hexifyTarget(TRON_WALLET)))

module.exports = treasury
