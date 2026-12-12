const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokens2 } = require('../helper/unwrapLPs')
const { sumUnknownTokens } = require('../helper/unknownTokens')

const HEX = ADDRESSES.pulse.HEX

const HEX_BOND_MANAGER = '0x1eAE95554914f6221D55a1C0B199d0B57bdfB3c8'
const BOND_MIGRATOR = '0x3FaCED611A1db97D575667f68467988E94700100'
const HSI_MANAGER = '0x8BD3d1472A656e312E94fB1BbdD599B8C51D18e3'
const HEX_STAKE_MARKET = '0x1D8CD741A06F28AfE343b0f7722E7BD6E9359001'

const MASTER_CHEF = '0xdDAeC037791e524e66Da154b4F1A1673eeE61C09' // HBR
const HBRP_CHEF = '0x76e945931624171759A85789Ad6613F2e83a1383'
const HBMC_CHEF = '0x4C75296d2c346f15a161F1bCb60a58e3AFEaE757'
const HBBR_CHEF = '0x02bE2Be60971838D0C4004Ec02BD87875642F649'

// V3 position managers: 9mm V3 and LibertySwap V3
const V3_NPMS = ['0xCC05bf158202b4F461Ede8843d76dcd7Bbad07f2', '0x19b1347900840e7a299F339868881750918FAD91']

// Contracts holding the V3 positions: user-deposit rehypothecated farms and the
// Investments contracts that compound the farms' fees into protocol-owned positions.
const V3_OWNERS = [
  '0xDfE00e10972E74610C4e0D31Af0A28a30Ab90552', // HBR rehyp farm
  '0xdDb1858c2ab38839448e4eC84215Fc25da7e3b5F', // HBBR rehyp farm
  '0xA9b11B5F3A7F30A6B1C161fD277eae35Bb7E950d', // HBR Investments (9mm)
  '0x8B92b056AA4a14fc197f5C71f86B855676B2aBC4', // HBR Investments (LibertySwap)
  '0x3B458e6cb1A060bbb6f09BB52A2Ce8F8483eb6d8', // HBBR Investments
  '0xDB439a8e53e1Bd3282C991B3653585474F5e7D49', // HBBR Investments pDAI/pCOCK
  '0xE24085fD3BCBCF6876ca191DE58469097bC05D83', // HBBR Investments pDAI/PLS
  '0x3C128b17B5c56b3b75ee83cEAe331d036bd3B45D', // HBBR Investments PRVX/PLS
  '0x4ef8bCF18a2f97DB049c84F5bd9b24890d6B1f52', // HBBR Investments pWBTC/pDAI
  '0xf743dd1B3E79E77a58cD595fAa11a3E391e34fB3', // HBBR Investments pCOCK/PLS
  '0xD4fc47A2CE250d9124c4eec6FE4E188faC258dda', // HBBR Investments INC/PLSX
  '0x959F8E0065345D9a2F202293f4f641d3eC87C3e8', // HBBR Investments pHEX/eHEX
  '0x6352aa555e6c3C6C94B06AA494fB431591021606', // HBBR Investments eHEX/PLS
]

const MATURITIES = [2999, 3999, 4999, 5999, 6999, 7999]

const abi = {
  hsiCount: 'function hsiCount(address user) view returns (uint256)',
  hsiLists: 'function hsiLists(address user, uint256 index) view returns (address)',
  hsiToken: 'function hsiToken(uint256 tokenId) view returns (address)',
  balanceOf: 'function balanceOf(address owner) view returns (uint256)',
  tokenOfOwnerByIndex: 'function tokenOfOwnerByIndex(address owner, uint256 index) view returns (uint256)',
  stakeDataFetch:
    'function stakeDataFetch() view returns (tuple(uint40 stakeId, uint72 stakedHearts, uint72 stakeShares, uint16 lockedDay, uint16 stakedDays, uint16 unlockedDay, bool isAutoStake))',
  maturityInfo:
    'function maturityInfo(uint16 maturity) view returns (uint72 hexBalance, address tokenAddress)',
  wrapped: 'function wrapped(uint16 maturity) view returns (uint256)',
  poolLength: 'function poolLength() view returns (uint256)',
  masterChefPoolInfo:
    'function poolInfo(uint256 pid) view returns (address lpToken, uint256 allocPoint, uint256 lastRewardTime, uint256 accHbrPerShare, uint256 totalStaked, address strategy)',
  hbrpChefPoolInfo:
    'function poolInfo(uint256 pid) view returns (address token, uint256 allocPoint, uint256 lastRewardTime, uint16 depositFeeBP, uint16 withdrawFeeBP, uint256 accTokensPerShare, bool isStarted, uint256 lpBalance, uint256 accReferralPerShare)',
}

async function tvl(api) {
  const hsiCount = await api.call({ target: HSI_MANAGER, abi: abi.hsiCount, params: HEX_BOND_MANAGER })
  const hsiAddresses = await api.multiCall({
    target: HSI_MANAGER,
    abi: abi.hsiLists,
    calls: Array.from({ length: Number(hsiCount) }, (_, index) => ({ params: [HEX_BOND_MANAGER, index] })),
  })

  // HSIs escrowed by the HEX Stake Market for listings and auctions
  const marketCount = await api.call({ target: HSI_MANAGER, abi: abi.balanceOf, params: HEX_STAKE_MARKET })
  const marketIds = await api.multiCall({
    target: HSI_MANAGER,
    abi: abi.tokenOfOwnerByIndex,
    calls: Array.from({ length: Number(marketCount) }, (_, index) => ({ params: [HEX_STAKE_MARKET, index] })),
  })
  const marketHsis = await api.multiCall({ target: HSI_MANAGER, abi: abi.hsiToken, calls: marketIds })

  const stakes = await api.multiCall({ abi: abi.stakeDataFetch, calls: [...hsiAddresses, ...marketHsis] })

  const maturityInfo = await api.multiCall({ target: HEX_BOND_MANAGER, abi: abi.maturityInfo, calls: MATURITIES })
  const wrapped = await api.multiCall({ target: BOND_MIGRATOR, abi: abi.wrapped, calls: MATURITIES })

  // HEX principal in custodied and escrowed stakes, settled HEX in redemption pots, and
  // Actuator HTT claims held by the migrator (redeemable 1:1 for HEX at maturity).
  api.add(HEX, stakes.map((stake) => stake.stakedHearts))
  api.add(HEX, maturityInfo.map((info) => info.hexBalance))
  api.add(HEX, wrapped)

  // Rehypothecated V3 farm positions and protocol-owned V3 positions (9mm V3 + LibertySwap V3)
  return sumTokens2({ api, owners: V3_OWNERS, resolveUniV3: true, uniV3ExtraConfig: { nftAddress: V3_NPMS } })
}

async function pool2(api) {
  const [masterChefPools, hbrpChefPools, hbmcChefPools, hbbrChefPools] = await Promise.all([
    api.fetchList({ target: MASTER_CHEF, lengthAbi: abi.poolLength, itemAbi: abi.masterChefPoolInfo }),
    api.fetchList({ target: HBRP_CHEF, lengthAbi: abi.poolLength, itemAbi: abi.hbrpChefPoolInfo }),
    api.fetchList({ target: HBMC_CHEF, lengthAbi: abi.poolLength, itemAbi: abi.hbrpChefPoolInfo }),
    api.fetchList({ target: HBBR_CHEF, lengthAbi: abi.poolLength, itemAbi: abi.hbrpChefPoolInfo }),
  ])
  masterChefPools.forEach((pool) => api.add(pool.lpToken, pool.totalStaked))
  ;[...hbrpChefPools, ...hbmcChefPools, ...hbbrChefPools].forEach((pool) => api.add(pool.token, pool.lpBalance))

  // Farm LPs pair the own tokens with HEX, WPLS, PLSX, INC or each other. Some pools stake
  // single tokens or V3 farm shares that are not LPs (the shares' positions are counted in tvl
  // and the shares themselves stay unpriced), so let the helper filter by symbol.
  const lps = [
    ...masterChefPools.map((pool) => pool.lpToken),
    ...[...hbrpChefPools, ...hbmcChefPools, ...hbbrChefPools].map((pool) => pool.token),
  ]
  return sumUnknownTokens({ api, lps, useDefaultCoreAssets: true, resolveLP: true })
}


module.exports = {
  misrepresentedTokens: true, // Actuator HTT claims are shown as HEX
  methodology:
    'TVL counts HEX principal in active custodied HSIs and in HSIs escrowed by the HEX Stake Market, settled HEX held in maturity redemption pots, the contractual 1:1 HEX redemption amount of Actuator HTTs held by the migrator, and the 9mm V3 / LibertySwap V3 positions held by the HBR and HBBR rehypothecated farms and the Investments contracts. Pool2 counts LP principal staked in the HBR, HBRP, HBMC and HBBR farm contracts.',
  pulse: {
    tvl,
    pool2,
  },
}
