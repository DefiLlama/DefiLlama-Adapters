const { call, multiCall } = require('../helper/chain/starknet')

const POSITIONS = '0x02e0af29598b407c8716b17f6d2795eca1b471413fa03fb145a5e33722184067' // Ekubo Positions
// Non-upgradeable Qubyt launchers. They own the LP NFTs and have no function to withdraw them:
// https://github.com/Qubytfun/qubyt-contracts (src/launcher.cairo, src/pair_launcher.cairo; same views).
// Paused launchers make no new launches, but their locked liquidity stays, so they stay in the list.
const LAUNCHERS = [
  '0x7a8463abb62b8dbd2c9852ec82c9711122897eaf2b55800e22a63db03c81c06', // main (STRK/ETH/USDC/strkBTC/ZEC)
  '0x15ad1a0a686ec1d86706be04c615f4abfe31d8f926052b6909a911006977be3', // QBYT pairs
  '0x5c2617dd49979aaaa1d308d59a3dec6a6c33876b183910c37bd77da8fd6c27b', // any Qubyt token pairs
  '0x4c3bd457c318607d28a05b4422e792d5307d1ccdeb6dd039d247311e9726950', // main v3 (STRK/ETH/USDC/strkBTC/SLAY/QBYT)
  '0x3350bbdfccf03f101257e6d9d9b4906b0a6f8923e5acd91cfdcf262f751d701', // any Qubyt token pairs v3
]
const QBYT = '0x44e0672fd5e50de73696693d3d9eebf3a06490d8b0012b6f0203c0d5325eccc'
const FULL_RANGE = '0x' + (88712960).toString(16) // math.cairo MAX_ALIGNED_TICK, bounds of the post-graduation position

const abi = (name, inputs, outputs) => ({
  name, type: 'function', customInput: 'address',
  inputs: inputs.map((name) => ({ name, type: 'felt' })),
  outputs: outputs.map((name) => ({ name, type: 'felt' })),
})

const ABIS = {
  launchCount: abi('launch_count', [], ['count']),
  launchAt: abi('launch_at', ['index'], ['token']),
  getLaunch: abi('get_launch', ['token'], [
    'token', 'creator', 'quote', 'positionId', 'tokenIsToken0', 'lowerMag', 'lowerSign', 'upperMag', 'upperSign',
    'feeBps', 'protocolBps', 'creatorBps', 'holderBps', 'burnBps', 'createdAt', 'launchIndex',
  ]),
  getPoolKey: abi('get_pool_key', ['token'], ['token0', 'token1', 'fee', 'tickSpacing', 'extension']),
  graduation: abi('graduation', ['token'], [
    'seenAt', 'graduatedAt', 'lpPositionId', 'pendingTokenLow', 'pendingTokenHigh', 'pendingQuoteLow', 'pendingQuoteHigh',
    'lpTokenLow', 'lpTokenHigh', 'lpQuoteLow', 'lpQuoteHigh', 'lpLiquidity',
  ]),
  tokenInfo: abi('get_token_info', ['id', 'poolKey', 'bounds'], [
    'sqrtRatioLow', 'sqrtRatioHigh', 'tickMag', 'tickSign', 'liquidity', 'amount0', 'amount1', 'fees0', 'fees1',
  ]),
}

const hex = (value) => '0x' + BigInt(value).toString(16)

async function tvl(api) {
  for (const launcher of LAUNCHERS) {
    const count = Number(await call({ target: launcher, abi: ABIS.launchCount }))
    if (!count) continue
    const tokens = await multiCall({
      target: launcher, abi: ABIS.launchAt, calls: Array.from({ length: count }, (_, i) => ({ params: [i] })),
    })
    const calls = tokens.map((token) => ({ params: [hex(token)] }))
    const launches = await multiCall({ target: launcher, abi: ABIS.getLaunch, calls })
    const keys = await multiCall({ target: launcher, abi: ABIS.getPoolKey, calls })
    const grads = await multiCall({ target: launcher, abi: ABIS.graduation, calls })

    const positions = []
    launches.forEach((launch, i) => {
      if (BigInt(launch.quote) === BigInt(QBYT)) return // own token
      const { token0, token1, fee, tickSpacing, extension } = keys[i]
      const add = (id, bounds) => positions.push({
        quote: hex(launch.quote),
        quoteIsToken1: BigInt(launch.tokenIsToken0) === 1n,
        params: [id, token0, token1, fee, tickSpacing, extension, ...bounds].map(hex),
      })
      add(launch.positionId, [launch.lowerMag, launch.lowerSign, launch.upperMag, launch.upperSign])
      if (BigInt(grads[i].lpPositionId) !== 0n) add(grads[i].lpPositionId, [FULL_RANGE, 1, FULL_RANGE, 0])
    })

    const infos = await multiCall({ target: POSITIONS, abi: ABIS.tokenInfo, calls: positions.map(({ params }) => ({ params })) })
    infos.forEach((info, i) => api.add(positions[i].quote, positions[i].quoteIsToken1 ? info.amount1 : info.amount0))
  }
}

module.exports = {
  methodology: 'Quote-token side (STRK, ETH, USDC, strkBTC, ZEC, SLAY) of the Ekubo liquidity locked forever in the Qubyt launchers. Launched tokens, QBYT and uncollected fees are not counted. Ekubo also counts these pools.',
  doublecounted: true,
  timetravel: false,
  start: '2026-12-06',
  starknet: { tvl },
}
