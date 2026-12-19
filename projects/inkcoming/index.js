const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokens2 } = require('../helper/unwrapLPs')
const { getLogs2 } = require('../helper/cache/getLogs')
const { getSqrtPriceX96AtTick } = require('../helper/utils/tick')

// inkcoming.fun launchpads on Ink. Every launch puts the coin supply single-sided into Uniswap pools and hands the
// position to a locker that can only collect fees: no code path ever removes the liquidity, so it is locked forever.
// Only the quote side is counted (what buyers paid in), not the launched coins and not uncollected fees.

// Uniswap v3 generation: the lockers own the v3 position NFTs (verified sources: FeeLocker, FlexFeeLocker,
// FlexFeeLockerV2; they can only collect fees, never decrease liquidity or move the NFT out)
const V3_NPM = '0xC0836E5B058BBE22ae2266e1AC488A1A0fD8DCE8'
const V3_LOCKERS = [
  '0x3722BFEDaB35223101729b799040583616f5A745', // FeeLocker, ETH launches
  '0x644549EbBD87352F6bfBa99b82523A03C9de7a56', // FlexFeeLocker, paired markets (ETH / stocks)
  '0x5103E2739aB46EC2168F76f057c631Eee7D4b844', // FlexFeeLockerV2, fee modes + moon curve
  '0xEA2F42242fb877fa434966F08B452058CFba6c17', // FeeLocker, NFT-404 launches (v1)
  '0x69829F61B1Cb06B2381A3c2Fbc33f76ceC1c2090', // FeeLocker, NFT-404 launches (v2)
  '0xeCA9c8D543eE9d32166C99FAa71337e5155E3E2d', // FeeLocker, NFT-404 launches (latest)
  '0xBE2BaB7C50D5c567DfACEf79563C6AC8d95b5f46', // FeeLocker, earlier generation
  '0xfB796B7CB08820644c9304B1E67ac852251f7a4A', // FeeLocker, earlier generation
]

// Uniswap v4 generation: V4FeeLockerInk owns the positions directly on the PoolManager (salt 0). The coin is always
// currency1, the quote currency0. The first locker has one range per pool (locks(id) ticks); the second also does
// moon-curve launches, several ranges per pool listed by rangesOf(id).
const V4_STATE_VIEW = '0x76fd297e2d437cd7f76d50f01afe6160f86e9990'
const V4_LOCKERS = [
  { locker: '0x9EA8AC56375EA093f83893DCe7a820BB80A45B1E', fromBlock: 55922931, multiRange: false },
  { locker: '0xE51a98043dD90fc0e1119b0e2a39F702e2FC45D8', fromBlock: 55985898, multiRange: true },
]

// quote assets a launch can be paired with; anything else (e.g. a market quoted in another launched coin) is skipped
const QUOTES = [
  ADDRESSES.null, // native ETH (v4)
  ADDRESSES.ink.WETH,
  ADDRESSES.ink.USDC,
  ADDRESSES.ink.USDT0,
  '0xe343167631d89B6Ffc58B88d6b7fB0228795491D', // USDG
  '0xa8ddb5Cd96b5222AFe198316E9A57CAA642850D5', // wNVDAx
  '0xc3FdBe3A68EE5dE461D30415a8165cf9Aefe1171', // wTSLAx
  '0x943BF64D566c32A2Bcd41AC92FB63C111cC9De8f', // wAAPLx
  '0x8e2eeD8b8B5E13Ea7BF38e50d7821d2C57309072', // wSPCXx
  '0x30987adF0B11dc698438a99BA04ec3a1AB2c7EaB', // wMSTRx
  '0x7d87fD6A379714194a797c0bBB8B40c30D250856', // wNFLXx
  '0x4A2df09536F62341C9f946427D16414C04e21342', // wPLTRx
  '0xE7E553Cd128F0011777323A0b44a7b96EA1CB540', // wSPYx
  '0x4C1AE29c159838fC1b224636E28E086EB69101f7', // wQQQx
]

const abi = {
  locked: 'event Locked(bytes32 indexed id, address indexed token, address creator)',
  locks: 'function locks(bytes32) view returns ((address currency0, address currency1, uint24 fee, int24 tickSpacing, address hooks) key, int24 tickLower, int24 tickUpper, address creator, address token, bool lpRewards, uint16 shareBps)',
  rangesOf: 'function rangesOf(bytes32 id) view returns ((int24 tickLower, int24 tickUpper, uint128 liquidity)[])',
  getSlot0: 'function getSlot0(bytes32 poolId) view returns (uint160 sqrtPriceX96, int24 tick, uint24 protocolFee, uint24 lpFee)',
  getPositionInfo: 'function getPositionInfo(bytes32 poolId, address owner, int24 tickLower, int24 tickUpper, bytes32 salt) view returns (uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128)',
}

const Q96 = 1n << 96n
const ZERO_SALT = '0x' + '0'.repeat(64)

// currency0 principal of a position at the pool price (Uniswap SqrtPriceMath.getAmount0Delta, rounded down)
function amount0Of(tickLower, tickUpper, liquidity, sqrtP) {
  const sa = getSqrtPriceX96AtTick(tickLower)
  const sb = getSqrtPriceX96AtTick(tickUpper)
  const L = BigInt(liquidity)
  if (L === 0n || sqrtP >= sb) return 0n
  const p = sqrtP > sa ? sqrtP : sa
  return ((L * Q96) * (sb - p) / sb) / p
}

async function tvl(api) {
  const quotes = new Set(QUOTES.map((a) => a.toLowerCase()))

  // v3 lockers: quote side of every position NFT they own
  await sumTokens2({ api, owners: V3_LOCKERS, resolveUniV3: true, uniV3ExtraConfig: { nftAddress: V3_NPM }, uniV3WhitelistedTokens: QUOTES })

  // v4 lockers: every locked pool, from the locker's own Locked events
  for (const { locker, fromBlock, multiRange } of V4_LOCKERS) {
    const logs = await getLogs2({ api, target: locker, eventAbi: abi.locked, fromBlock })
    const ids = [...new Set(logs.map((l) => l.id))]
    if (!ids.length) continue
    const locks = await api.multiCall({ target: locker, abi: abi.locks, calls: ids })
    const ranges = multiRange
      ? await api.multiCall({ target: locker, abi: abi.rangesOf, calls: ids })
      : locks.map((l) => [{ tickLower: l.tickLower, tickUpper: l.tickUpper }])
    const slot0s = await api.multiCall({ target: V4_STATE_VIEW, abi: abi.getSlot0, calls: ids })

    // one entry per distinct position (pool, ticks); liquidity is read from the PoolManager
    const positions = []
    ids.forEach((id, i) => {
      const quote = locks[i].key.currency0
      if (!quotes.has(quote.toLowerCase())) return
      const seen = new Set()
      for (const r of ranges[i]) {
        const tickLower = Number(r.tickLower)
        const tickUpper = Number(r.tickUpper)
        if (seen.has(tickLower + ':' + tickUpper)) continue
        seen.add(tickLower + ':' + tickUpper)
        positions.push({ id, quote, sqrtP: BigInt(slot0s[i].sqrtPriceX96), tickLower, tickUpper })
      }
    })
    const infos = await api.multiCall({
      target: V4_STATE_VIEW, abi: abi.getPositionInfo,
      calls: positions.map((p) => ({ params: [p.id, locker, p.tickLower, p.tickUpper, ZERO_SALT] })),
    })
    positions.forEach((p, i) => {
      if (p.sqrtP === 0n) return
      api.add(p.quote, amount0Of(p.tickLower, p.tickUpper, infos[i].liquidity, p.sqrtP).toString())
    })
  }
}

module.exports = {
  methodology: 'Quote-token side (ETH, USDG and the wrapped xStocks) of the Uniswap v3 and v4 liquidity locked forever by the inkcoming.fun launchpad lockers, computed from each locked position\'s liquidity, range and the pool price. Launched coins, markets quoted in other launched coins and uncollected fees are not counted. Uniswap also counts these pools.',
  doublecounted: true,
  timetravel: false,
  start: '2026-08-23',
  ink: { tvl },
}
