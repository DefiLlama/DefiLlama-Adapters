const ADDRESSES = require('../helper/coreAssets.json')
const { call, multiCall } = require('../helper/chain/starknet')

// memeow launchpads (MemeowLaunchpad, non-upgradeable). Each launched coin gets one extension-free Ekubo pool; the
// pad deposits the whole supply single-sided and holds the position directly in Ekubo Core (owner = pad, salt 0).
// No code path ever removes liquidity, so every position is locked forever. Source: contracts/starknet/src/launchpad.cairo
const EKUBO_CORE = '0x00000005dd3d2f4429af886cd1a3b08289dbcea99a294197e9eb43b0e0325b4b'
const ZEC = '0x05ce53b9b68fb8e9ecab9283a96d97948914733fd6ed8d9a53a276a419497841'
const PADS = [
  ['0x05a51427225759de213fd74d71251a6da1f27a63f5afcf5edbb1d3282d4d62be', ADDRESSES.starknet.ETH], // 1%
  ['0x005f17a180aad6b82ab878e5d5bbd9756d58f0e8343efd2ebab5af4aab1e7bc2', ADDRESSES.starknet.ETH], // 1%
  ['0x0271a8a84a8fa567c3b890bc0b9f69b215faddef7bf9e5accb7c91d91b53df03', ADDRESSES.starknet.ETH], // 2%
  ['0x004d8dae29f78bf58185c0a22db0830077d1b64f52fa4fc7fc8ab70606ba9c51', ADDRESSES.starknet.STRK], // 1%
  ['0x078e159599de6bdaf1510759019f646f85321dc9b0827e6b7e6449ad7b88830c', ADDRESSES.starknet.STRK], // 2%
  ['0x04685370ee8bf2159b64abd77b5f7772ded4cad4ecdb757b5338585ba52a4ccc', ADDRESSES.starknet.USDC_CIRCLE], // 1%
  ['0x021f9d194864b8b6924d48be37fef605bc700ce5c05139aa4f328ce54b7a77fb', ADDRESSES.starknet.USDC_CIRCLE], // 2%
  ['0x07b643757d49a9fd4faf3c947fb15a0a9724cbb70aec000f6e0d0d3047a30dbe', ZEC], // 1%
  ['0x061b05abf4c2da4b3895eef30f5322b45d438bbb7d25881fe3d3375e0b39d29c', ZEC], // 2%
  ['0x06ef1706620db069b32c968be2be1b79b712b78154b3025acff22b0668146cc2', ADDRESSES.starknet.STRKBTC], // 1%
  ['0x0413a08ff209df97acf9feb903d86902ad60c83ea022c0beab1277aef63473c8', ADDRESSES.starknet.STRKBTC], // 2%
]

const abi = (name, inputs, outputs) => ({
  name, type: 'function', customInput: 'address',
  inputs: inputs.map((name) => ({ name, type: 'felt' })),
  outputs: outputs.map((name) => ({ name, type: 'felt' })),
})

const ABIS = {
  coinCount: abi('coin_count', [], ['count']),
  coinAt: abi('coin_at', ['index'], ['coin']),
  coinInfo: abi('coin_info', ['coin'], [
    'creator', 'feeRecipient', 'coinIsToken0', 'token0', 'token1', 'fee', 'tickSpacing', 'extension',
    'lowerMag', 'lowerSign', 'upperMag', 'upperSign', 'launchedAt',
  ]),
  poolPrice: abi('get_pool_price', ['token0', 'token1', 'fee', 'tickSpacing', 'extension'], [
    'sqrtRatioLow', 'sqrtRatioHigh', 'tickMag', 'tickSign',
  ]),
  position: abi('get_position_with_fees', [
    'token0', 'token1', 'fee', 'tickSpacing', 'extension', 'salt', 'owner', 'lowerMag', 'lowerSign', 'upperMag', 'upperSign',
  ], ['liquidity', 'feesPerLiquidity0', 'feesPerLiquidity1', 'fees0', 'fees1', 'feesPerLiquidityCurrent0', 'feesPerLiquidityCurrent1']),
}

const Q128 = 1n << 128n
const HALF_LN_BASE = Math.log(1.000001) / 2
const hex = (value) => '0x' + BigInt(value).toString(16)

// Ekubo sqrt ratio (0.128 fixed point) of a tick: sqrt(1.000001^tick) * 2^128. Float precision is ample for TVL.
function sqrtRatioAt(mag, sign) {
  const tick = Number(mag) * (BigInt(sign) ? -1 : 1)
  const [mantissa, exponent] = Math.exp(tick * HALF_LN_BASE).toExponential(15).split('e')
  const scaled = BigInt(mantissa.replace('.', '')) * Q128
  const shift = Number(exponent) - 15
  return shift >= 0 ? scaled * 10n ** BigInt(shift) : scaled / 10n ** BigInt(-shift)
}

// Quote-token principal of a position (uncollected fees excluded).
function quoteAmount({ liquidity, sqrtRatio, lower, upper, quoteIsToken1 }) {
  const sqrtLower = sqrtRatioAt(...lower)
  const sqrtUpper = sqrtRatioAt(...upper)
  const price = sqrtRatio < sqrtLower ? sqrtLower : sqrtRatio > sqrtUpper ? sqrtUpper : sqrtRatio
  if (quoteIsToken1) return liquidity * (price - sqrtLower) / Q128
  return liquidity * Q128 / price - liquidity * Q128 / sqrtUpper
}

async function tvl(api) {
  for (const [pad, quote] of PADS) {
    const count = Number(await call({ target: pad, abi: ABIS.coinCount }))
    if (!count) continue
    const coins = await multiCall({
      target: pad, abi: ABIS.coinAt, calls: Array.from({ length: count }, (_, i) => ({ params: [i] })),
    })
    const infos = await multiCall({ target: pad, abi: ABIS.coinInfo, calls: coins.map((coin) => ({ params: [hex(coin)] })) })
    const keys = infos.map((i) => [i.token0, i.token1, i.fee, i.tickSpacing, i.extension].map(hex))
    const prices = await multiCall({ target: EKUBO_CORE, abi: ABIS.poolPrice, calls: keys.map((params) => ({ params })) })
    const positions = await multiCall({
      target: EKUBO_CORE, abi: ABIS.position,
      calls: infos.map((i, idx) => ({
        params: [...keys[idx], '0x0', pad, ...[i.lowerMag, i.lowerSign, i.upperMag, i.upperSign].map(hex)],
      })),
    })

    infos.forEach((info, idx) => {
      // coin = token0 means the quote token is token1
      const quoteIsToken1 = BigInt(info.coinIsToken0) === 1n
      if (BigInt(quoteIsToken1 ? info.token1 : info.token0) !== BigInt(quote)) throw new Error('memeow: unexpected quote token')
      const amount = quoteAmount({
        liquidity: BigInt(positions[idx].liquidity),
        sqrtRatio: BigInt(prices[idx].sqrtRatioLow) + (BigInt(prices[idx].sqrtRatioHigh) << 128n),
        lower: [info.lowerMag, info.lowerSign],
        upper: [info.upperMag, info.upperSign],
        quoteIsToken1,
      })
      api.add(quote, amount.toString())
    })
  }
}

module.exports = {
  methodology: 'Quote-token side (ETH, STRK, USDC, ZEC, strkBTC) of the Ekubo liquidity locked forever by the memeow launchpads, computed from each position\'s liquidity, range and the pool price. Launched coins and uncollected fees are not counted. Ekubo also counts these pools.',
  doublecounted: true,
  timetravel: false,
  start: '2026-09-23',
  starknet: { tvl },
}
