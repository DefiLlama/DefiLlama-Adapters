const { sumTokens2, nullAddress } = require('../helper/unwrapLPs')
const { getLogs2 } = require('../helper/cache/getLogs')

// https://docs.clink.family/dev/contracts/
const FROM_BLOCK = 26716665
const V3_LOCKER = '0x72C44d8cF708B603809894abAFbDdDDC524B1C3D'
const V4_LOCKER = '0xCe27b9e26Ca4B81FF8700645ef23e9eCa77fEC8B'
const CURVE = '0xCD93D46DDD3F8dCa6ae2d4Fb09e96424E1F6C5aa'
const CURVE_FROM_BLOCK = 26723497
const SALE_FACTORY = '0xe81143B80CCeF5a33Cf4dBacaFd4219f761BF6A6'

const positionLockedAbi = 'event PositionLocked(address indexed token, uint256 indexed positionId, address quoteToken, address indexed creatorFeeRecipient, uint16 protocolFeeBps)'
const curveLaunchedAbi = 'event CurveLaunched(address indexed token, address indexed creator, address indexed quoteToken, uint256 configId, uint256 target, uint256 virtualQuote, address pair, address creatorFeeRecipient, string name, string symbol, string metadataURI)'
const curveOfAbi = 'function curveOf(address token) view returns ((address quoteToken, uint8 phase, uint40 launchedAt, uint40 closedAt, uint128 reserve, uint128 fees, uint128 target, uint128 virtualQuote, uint128 sold, uint16 feeBps, uint16 listingFeeBps, uint16 protocolFeeBps, uint16 buybackFeeBps, address creatorFeeRecipient, uint96 targetEth, address buyback))'

async function tvl(api) {
  const v3Locks = await getLogs2({ api, target: V3_LOCKER, fromBlock: FROM_BLOCK, eventAbi: positionLockedAbi, extraKey: 'v3' })
  const v4Locks = await getLogs2({ api, target: V4_LOCKER, fromBlock: FROM_BLOCK, eventAbi: positionLockedAbi, extraKey: 'v4' })
  const curves = await getLogs2({ api, target: CURVE, fromBlock: CURVE_FROM_BLOCK, eventAbi: curveLaunchedAbi })

  // Coins launched on Clink never count, CLINK itself included, also where they are what another coin is paired with
  const launched = new Set([...v3Locks, ...v4Locks, ...curves].map((i) => i.token.toLowerCase()))
  const isCounted = (token) => !launched.has(token.toLowerCase())
  const pairAssets = (locks) => [...new Set(locks.map((i) => i.quoteToken.toLowerCase()))].filter(isCounted)

  // Uniswap positions of the direct launches: the lockers have no function that takes liquidity out
  const lockedPositions = async (locks, configKey) => {
    const positionIds = locks.filter((i) => isCounted(i.quoteToken)).map((i) => i.positionId.toString())
    if (positionIds.length) await sumTokens2({ api, uniV3WhitelistedTokens: pairAssets(locks), [configKey]: { positionIds } })
  }
  await lockedPositions(v3Locks, 'uniV3ExtraConfig')
  await lockedPositions(v4Locks, 'uniV4ExtraConfig')

  // what buyers have paid into bonding curves that are not listed on Uniswap V2 yet
  const states = await api.multiCall({ abi: curveOfAbi, target: CURVE, calls: curves.map((i) => i.token) })
  states.forEach((i) => { if (isCounted(i.quoteToken)) api.add(i.quoteToken, i.reserve) })

  // what presales have raised and not listed or paid back yet
  const sales = await api.fetchList({ lengthAbi: 'totalSales', itemAbi: 'allSales', target: SALE_FACTORY })
  if (sales.length) await sumTokens2({ api, owners: sales, tokens: [nullAddress] })
}

module.exports = {
  doublecounted: true, // the locked positions are in Uniswap V3 and V4 pools
  methodology: 'The pair asset side (ETH, WBTC, XAUt, tokenized stocks and others) of the Uniswap V3 and V4 positions locked for good at launch, what buyers have paid into bonding curves that are not listed yet, and the ETH held by running presales. Coins launched on Clink are not counted, CLINK included.',
  start: '2026-12-26',
  ethereum: { tvl },
}
