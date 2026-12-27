const ADDRESSES = require('../helper/coreAssets.json')
const sdk = require("@defillama/sdk");
const { staking, } = require("../helper/staking");
const { sumTokens2, nullAddress, } = require("../helper/unwrapLPs");

const USDC = ADDRESSES.ethereum.USDC;
const FXS = ADDRESSES.ethereum.FXS;
const FRAX_3CRV = '0xd632f22692fac7611d2aa1c0d552930d43caed3b'
const T_3CRV = '0x6c3F90f043a72FA612cbac8115EE7e52BDe6E490'

const veFXS_StakingContract = "0xc8418aF6358FFddA74e09Ca9CC3Fe03Ca6aDC5b0";
const INVESTOR_AMO = '0xb1748c79709f4ba2dd82834b8c82d4a505003f27'
const WTGXX = '0x1feCF3d9d4Fee7f2c02917A66028a48C6706c179'
const USTB = '0x43415eB6ff9DB7E26A15b704e7A3eDCe97d31C4e'
const WTGXX_START_BLOCK = 20750716
const USTB_START_BLOCK = 18725909
const FRAX_3CRV_VAULT_START_BLOCK = 12724227
const YFRAX_3CRV_VAULT_START_BLOCK = 12402552
const CVX_FXS_FRAX_BP_START_BLOCK = 15308990

const POOL_STAKING_CONTRACTS = [
  "0xD875628B942f8970De3CcEaf6417005F68540d4f",
  "0xa29367a3f057F3191b62bd4055845a33411892b6",
  "0xda2c338350a0E59Ce71CDCED9679A3A590Dd9BEC",
  "0xDc65f3514725206Dd83A8843AAE2aC3D99771C88",
];
const LP_ADDRESSES = [
  //Uniswap FRAX/WETH LP
  "0xFD0A40Bc83C5faE4203DEc7e5929B446b07d1C76",
  //Uniswap FRAX/USDC LP
  "0x97C4adc5d28A86f9470C70DD91Dc6CC2f20d2d4D",
  //Uniswap FRAX/FXS LP
  "0xE1573B9D29e2183B1AF0e743Dc2754979A40D237",
  //Uniswap FXS/WETH LP
  "0xecBa967D84fCF0405F6b32Bc45F4d36BfDBB2E81",
];

async function get3CRVRatio(api) {
  const [
    frax3crvSupply,
    bal_3crv,
  ] = await Promise.all([
    api.call({ abi: 'erc20:totalSupply', target: FRAX_3CRV, }),
    api.call({ abi: 'erc20:balanceOf', target: T_3CRV, params: FRAX_3CRV, }),
  ])
  return bal_3crv / frax3crvSupply
}

async function addFrax3CRV(api, balances) {
  const vault = '0x49ee75278820f409ecd67063D8D717B38d66bd71'
  const [
    frax3crvBal,
    ratio3CRV,
  ] = await Promise.all([
    api.call({ abi: 'uint256:FRAX3CRVInVault', target: vault }),
    get3CRVRatio(api),
  ])
  sdk.util.sumSingleBalance(balances, T_3CRV, ratio3CRV * frax3crvBal, api.chain)
}

async function addyFrax3CRV(api, balances) {
  const vault = '0x72170Cdc48C33a6AE6B3E83CD387ca3Fb9105da2'
  const yFRAX3CRV = '0xB4AdA607B9d6b2c9Ee07A275e9616B84AC560139'
  const [
    yfrax3crvBal,
    pricePerShare,
    ratio3CRV,
  ] = await Promise.all([
    api.call({ abi: 'uint256:yvCurveFRAXBalance', target: vault }),
    api.call({ abi: 'uint256:pricePerShare', target: yFRAX3CRV }),
    get3CRVRatio(api),
  ])
  sdk.util.sumSingleBalance(balances, T_3CRV, yfrax3crvBal * ratio3CRV * (pricePerShare / 1e18), api.chain)
  return sumTokens2({ balances, api, owner: vault, tokens: [USDC] })
}


async function addCvxFRAX_BP(api, balances) {
  const convexFRAXBP = '0x7e880867363A7e321f5d260Cade2B0Bb2F717B02'
  const crvFRAX = '0x3175Df0976dFA876431C2E9eE6Bc45b65d3473CC'
  const crvFRAXPool = '0xdcef968d416a41cdac0ed8702fac8128a64241a2'
  const [
    cvxFraxBal,
    usdcBal,
    poolSupply,
  ] = await Promise.all([
    
    api.call({ abi: 'erc20:balanceOf', target: convexFRAXBP, params: INVESTOR_AMO }),
    api.call({ abi: 'erc20:balanceOf', target: USDC, params: crvFRAXPool }),
    api.call({ abi: 'erc20:totalSupply', target: crvFRAX }),
  ])
  sdk.util.sumSingleBalance(balances, USDC, usdcBal * cvxFraxBal / poolSupply, api.chain)
}

async function addCvxFXSFRAX_BP(api, balances) {
  const userAccount = '0x2AA609715488B09EFA93883759e8B089FBa11296'
  const vault = '0x963f487796d54d2f27ba6f3fbe91154ca103b199'
  const crvFRAX = '0x3175Df0976dFA876431C2E9eE6Bc45b65d3473CC'
  const crvFRAXPool = '0xdcef968d416a41cdac0ed8702fac8128a64241a2'
  const [
    cvxFraxBal,
    usdcBal,
    poolSupply,
  ] = await Promise.all([
    api.call({ abi: 'function lockedLiquidityOf(address) view returns (uint256)', target: vault, params: userAccount }),
    api.call({ abi: 'erc20:balanceOf', target: USDC, params: crvFRAXPool }),
    api.call({ abi: 'erc20:totalSupply', target: crvFRAX }),
  ])
  sdk.util.sumSingleBalance(balances, USDC, usdcBal * cvxFraxBal / poolSupply, api.chain)
}


async function addUSDCPools(api, balances) {
  return sumTokens2({
    balances, api, owners: [
      '0x3C2982CA260e870eee70c423818010DfeF212659',
      '0x1864Ca3d47AaB98Ee78D11fc9DCC5E7bADdA1c0d',
      '0x2fE065e6FFEf9ac95ab39E5042744d695F560729',
    ], tokens: [USDC]
  })
}

const INVESTOR_AMO_TOKENS = [
  ['0x0f2d719407fdbeff09d87557abb7232601fd9f29', 13025432], // Synapse
  [ADDRESSES.ethereum.WBTC, 0], // Wrapped BTC
  [ADDRESSES.ethereum.USDC, 0], // USD Coin
  ['0x8e870d67f660d95d5be530380d0ec0bd388289e1', 0], // PAX
  ['0xc91a71a1ffa3d8b22ba615ba1b9c01b2bbbf55ad', 14958731], // ZigZag
  ['0x0ab87046fbb341d058f17cbc4c1133f25a20a52f', 13676133], // Governance OHM
  ['0xbcca60bb61934080951369a648fb03df4f96263c', 0], // Aave interest bearing USDC
  ['0xbc396689893d065f41bc2c6ecbee5e0085233447', 0], // Perpetual
  ['0xc5102fe9359fd9a28f877a67e36b0f050d81a3cc', 14923678], // Hop
  ['0xc18360217d8f7ab5e7c516566761ea12ce7f9d72', 13533418], // Ethereum Name Service
  ['0x6c3f90f043a72fa612cbac8115ee7e52bde6e490', 0], // Curve.fi DAI/USDC/USDT
  ['0xf1dc500fde233a4055e25e5bbf516372bc4f6871', 13624970], // Saddle DAO
  [nullAddress, 0], // Ether
  [ADDRESSES.ethereum.TUSD, 0], // TrueUSD
  ['0x15b7c0c907e4c6b9adaaaabc300c08991d6cea05', 13171881], // Gelato Network Token
  ['0x4da27a545c0c5b758a6ba100e3a049001de870f5', 0], // Staked Aave
  [ADDRESSES.ethereum.CVX, 12451002], // Convex Token
  [ADDRESSES.ethereum.CRV, 0], // Curve DAO Token
  ['0x0d02755a5700414b26ff040e1de35d337df56218', 14415232], // Bend Token
  [ADDRESSES.ethereum.BUSD, 0], // Binance USD
  ['0xbc6da0fe9ad5f3b0d58160288917aa56653660e9', 11937214], // Alchemix USD
  ['0xaa0c3f5f7dfd688c6e646f66cd2a6b66acdbe434', 16444686], // Staked CvxCrv
]

async function addInvestorAMO(api, balances, block) {
  const tokens = INVESTOR_AMO_TOKENS
    .filter(([, startBlock]) => block >= startBlock)
    .map(([token]) => token)
  return sumTokens2({
    balances,
    api, owner: INVESTOR_AMO,
    tokens,
  })
}

const ethereumTvl = async (api) => {
  const block = await api.getBlock();
  let balances = {};

  const tasks = [
    addUSDCPools(api, balances),
    addInvestorAMO(api, balances, block),
  ]
  if (block >= FRAX_3CRV_VAULT_START_BLOCK)
    tasks.push(addFrax3CRV(api, balances))
  if (block >= YFRAX_3CRV_VAULT_START_BLOCK)
    tasks.push(addyFrax3CRV(api, balances))
  if (block >= CVX_FXS_FRAX_BP_START_BLOCK)
    tasks.push(addCvxFXSFRAX_BP(api, balances))

  await Promise.all(tasks)

  const tokensAndOwners = []
  if (block >= WTGXX_START_BLOCK)
    tokensAndOwners.push([WTGXX, '0x860cc723935fc9a15ff8b1a94237a711dfef7857'])
  if (block >= USTB_START_BLOCK)
    tokensAndOwners.push([USTB, '0x5fbAa3A3B489199338fbD85F7E3D444dc0504F33'])
  if (tokensAndOwners.length)
    await sumTokens2({ balances, api, tokensAndOwners })
  return balances
};

module.exports = {
  doublecounted: true,
  ethereum: {
    staking: staking(veFXS_StakingContract, FXS),
    pool2: staking(POOL_STAKING_CONTRACTS, LP_ADDRESSES),
    tvl: ethereumTvl,
  },
  hallmarks: [
    ['2022-05-07', "UST depeg"],
  ],
  methodology:
    "Counts liquidty as the Collateral USDC on all AMOs, USDC POOLs, FRAX3CRV and FEI3CRVs through their Contracts",
};
