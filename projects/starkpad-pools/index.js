const { call, multiCall, getLogs } = require('../helper/chain/starknet')

// STARKPad launch liquidity on Ekubo: https://starkpad.fun
// Every contract below holds its positions forever: none has a function that removes liquidity or moves a position.
const CORE = '0x00000005dd3d2f4429af886cd1a3b08289dbcea99a294197e9eb43b0e0325b4b' // Ekubo Core
const POSITIONS = '0x02e0af29598b407c8716b17f6d2795eca1b471413fa03fb145a5e33722184067' // Ekubo Positions
// StarkPadFeeLocker: current direct launches. It is each pool's Ekubo extension and only LP, holding the position
// in Core itself (no Positions NFT). https://voyager.online/contract/0x007e64319cf296e0a4946d63e9060de28412cd174612d0a2e4c44aa4da27fda8
const FEE_LOCKER = '0x007e64319cf296e0a4946d63e9060de28412cd174612d0a2e4c44aa4da27fda8'
// Earlier lockers (v3 and v4), which keep their launches' Positions NFTs. New launches no longer use them.
const LEGACY_LOCKERS = [
  { target: '0x02ac4d26a516f14550b81d57b4b6390ff1366fb0706accf547d397136885911', fromBlock: 16234000 },
  { target: '0x0190653f92a1aa8e5834b687775cfa9c0c15899f3be22396d98dff46983c989f', fromBlock: 16234000 },
]
const REGISTERED = '0x1d2e174878da0d37d30e459c46a086c396c158c8b5d33d7ec5b32e77902c084' // selector of the lockers' Registered(id, token) event
// Bonding-curve pad: a graduated curve's STRK goes into a full-range Positions NFT the pad keeps.
const PAD = '0x047736b80d5bc29516bb11bca8a473127510b960606597b2e04d15083ebacc89'
const FULL_RANGE = 88712960 // curve pad ekubo.cairo full_range_bounds: floor(MAX_TICK 88722883 / 19802) * 19802
const STARKPAD = '0x039db4cc1c98ebb3e7dbf74b9af26f551a114e8de10dadce764b070386acc779' // the project's own token: reported as staking, never as TVL
const isOwn = (quote) => same(quote, STARKPAD)

const abi = (name, inputs, outputs) => ({
  name, type: 'function', customInput: 'address',
  inputs: inputs.map((name) => ({ name, type: 'felt' })),
  outputs: outputs.map((name) => ({ name, type: 'felt' })),
})
const POSITION = ['token', 'quote', 'token0', 'token1', 'fee', 'tickSpacing', 'extension', 'lowerMag', 'lowerSign', 'upperMag', 'upperSign']

const ABIS = {
  launchCount: abi('launch_count', [], ['count']),
  position: abi('position', ['id'], POSITION),
  // (liquidity, fees0, fees1) of the fee locker's Core position
  positionState: abi('position_state', ['id'], ['liquidity', 'fees0', 'fees1']),
  poolPrice: abi('get_pool_price', ['token0', 'token1', 'fee', 'tickSpacing', 'extension'], ['sqrtLow', 'sqrtHigh', 'tickMag', 'tickSign']),
  tokenInfo: abi('get_token_info', ['id', 'poolKey', 'bounds'], [
    'sqrtRatioLow', 'sqrtRatioHigh', 'tickMag', 'tickSign', 'liquidity', 'amount0', 'amount1', 'fees0', 'fees1',
  ]),
  tokenCount: abi('token_count', [], ['count']),
  tokenAt: abi('token_at', ['index'], ['token']),
  getLaunch: abi('get_launch', ['token'], [
    'exists', 'creator', 'quote', 'createdAt', 'protocolFeeBps', 'creatorFeeBps', 'lpCreatorShareBps',
    'virtualQuoteLow', 'virtualQuoteHigh', 'launchFeeBps', 'launchFeeWindow', 'maxBuyLow', 'maxBuyHigh',
    'maxBuyWindow', 'allowlistWindow', 'allowlistCount', 'lpPositionId', 'launcher',
  ]),
  poolKey: abi('pool_key', ['token'], ['token0', 'token1', 'fee', 'tickSpacing', 'extension']),
}

const hex = (value) => '0x' + BigInt(value).toString(16)
const same = (a, b) => BigInt(a) === BigInt(b)
const Q128 = 2 ** 128

// Ekubo: price = 1.000001^tick, sqrt ratio = sqrt(price) * 2^128 (0.128 fixed point)
const tickToSqrt = (mag, sign) => Math.exp((Number(sign) ? -1 : 1) * Number(mag) / 2 * Math.log(1.000001)) * Q128

// Token amounts of `liquidity` in [lower, upper] at the pool's current sqrt ratio (Uniswap v3 / Ekubo range math).
function amounts(liquidity, sqrt, lower, upper) {
  const L = Number(liquidity)
  const p = Math.min(Math.max(sqrt, lower), upper)
  return { amount0: L * (upper - p) / (p * upper) * Q128, amount1: L * (p - lower) / Q128 }
}

async function feeLockerPositions(api, own) {
  const count = Number(await call({ target: FEE_LOCKER, abi: ABIS.launchCount }))
  if (!count) return
  const calls = Array.from({ length: count }, (_, i) => ({ params: [i + 1] })) // launch ids start at 1
  const positions = await multiCall({ target: FEE_LOCKER, abi: ABIS.position, calls })
  const states = await multiCall({ target: FEE_LOCKER, abi: ABIS.positionState, calls })
  const prices = await multiCall({
    target: CORE, abi: ABIS.poolPrice,
    calls: positions.map((p) => ({ params: [p.token0, p.token1, p.fee, p.tickSpacing, p.extension].map(hex) })),
  })
  positions.forEach((p, i) => {
    if (!same(p.extension, FEE_LOCKER)) throw new Error('Unexpected STARKPad fee-locker pool')
    if (isOwn(p.quote) !== own) return
    const sqrt = Number(BigInt(prices[i].sqrtLow) + (BigInt(prices[i].sqrtHigh) << 128n))
    const { amount0, amount1 } = amounts(states[i].liquidity, sqrt,
      tickToSqrt(p.lowerMag, p.lowerSign), tickToSqrt(p.upperMag, p.upperSign))
    const quoteAmount = same(p.quote, p.token0) ? amount0 : amount1
    api.add(hex(p.quote), BigInt(Math.floor(quoteAmount)))
  })
}

// Positions NFTs: Ekubo's own get_token_info computes the amounts.
async function nftPositions(api, nfts) {
  if (!nfts.length) return
  const infos = await multiCall({ target: POSITIONS, abi: ABIS.tokenInfo, calls: nfts.map(({ params }) => ({ params })) })
  infos.forEach((info, i) => api.add(nfts[i].quote, nfts[i].quoteIsToken0 ? info.amount0 : info.amount1))
}

async function legacyLockerPositions(api, own) {
  const nfts = []
  for (const { target, fromBlock } of LEGACY_LOCKERS) {
    const logs = await getLogs({ target, fromBlock, topics: [REGISTERED] })
    const ids = [...new Set(logs.map((log) => hex(log.keys[1])))]
    if (!ids.length) continue
    const positions = await multiCall({ target, abi: ABIS.position, calls: ids.map((id) => ({ params: [id] })) })
    positions.forEach((p, i) => {
      if (isOwn(p.quote) !== own) return
      nfts.push({
        quote: hex(p.quote), quoteIsToken0: same(p.quote, p.token0),
        params: [ids[i], p.token0, p.token1, p.fee, p.tickSpacing, p.extension, p.lowerMag, p.lowerSign, p.upperMag, p.upperSign].map(hex),
      })
    })
  }
  await nftPositions(api, nfts)
}

async function graduatedCurvePositions(api) {
  const count = Number(await call({ target: PAD, abi: ABIS.tokenCount }))
  if (!count) return
  const tokens = await multiCall({ target: PAD, abi: ABIS.tokenAt, calls: Array.from({ length: count }, (_, i) => ({ params: [i] })) })
  const calls = tokens.map((token) => ({ params: [hex(token)] }))
  const launches = await multiCall({ target: PAD, abi: ABIS.getLaunch, calls })
  const migrated = launches.map((l, i) => ({ ...l, token: hex(tokens[i]) }))
    .filter((l) => BigInt(l.lpPositionId) !== 0n && !same(l.quote, STARKPAD))
  if (!migrated.length) return
  const keys = await multiCall({ target: PAD, abi: ABIS.poolKey, calls: migrated.map(({ token }) => ({ params: [token] })) })
  await nftPositions(api, migrated.map((l, i) => ({
    quote: hex(l.quote), quoteIsToken0: same(l.quote, keys[i].token0),
    params: [l.lpPositionId, keys[i].token0, keys[i].token1, keys[i].fee, keys[i].tickSpacing, keys[i].extension, FULL_RANGE, 1, FULL_RANGE, 0].map(hex),
  })))
}

async function tvl(api) {
  await feeLockerPositions(api, false)
  await legacyLockerPositions(api, false)
  await graduatedCurvePositions(api)
}

// STARKPAD held as the quote side of launch pools paired with it. Graduated curves are STRK only.
async function staking(api) {
  await feeLockerPositions(api, true)
  await legacyLockerPositions(api, true)
}

module.exports = {
  methodology: 'Counts only the quote-token side (STRK) of the Ekubo liquidity that STARKPad launches lock forever: positions held by the STARKPad fee locker, by the earlier v3/v4 lockers, and by the bonding-curve pad for graduated tokens. Launched tokens and uncollected fees are not counted. STARKPAD on the quote side of launch pools paired with it is reported under staking, not TVL. Ekubo also counts these pools.',
  doublecounted: true,
  timetravel: false,
  start: '2026-10-11',
  starknet: { tvl, staking },
}
