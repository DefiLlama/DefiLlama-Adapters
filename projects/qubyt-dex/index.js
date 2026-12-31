const { call, multiCall, sumTokens } = require('../helper/chain/starknet')

// Qubyt DEX, Qubyt's own exchange on Starknet: https://github.com/Qubytfun/qubyt-contracts/tree/main/dex
// QubytDexLauncher v1, v2 (paused, pools still trade) and v3: one pool per coin
const LAUNCHERS = [
  '0x254a3b61e824c8493275cf7d6520a9e6d0e87efb698cb484e33bef0ed3e3264',
  '0x5210ce26c6e33ec183d94eff53358f797d1e743ced8d7cedfecf311e229cefd',
  '0x7ed4e7b071683adf6695688983450f0406663ed975065daf6a613eb56332011',
]
const FACTORY = '0x67f3070544f1370c169f8b6979e1d08be12870129a460c3a13c4efc5e1439f6' // QubytFactory: x*y=k pairs
const QBYT = '0x44e0672fd5e50de73696693d3d9eebf3a06490d8b0012b6f0203c0d5325eccc'

const abi = (name, inputs, outputs) => ({
  name, type: 'function', customInput: 'address',
  inputs: inputs.map((name) => ({ name, type: 'felt' })),
  outputs: outputs.map((name) => ({ name, type: 'felt' })),
})

const ABIS = {
  launchCount: abi('launch_count', [], ['count']),
  launchAt: abi('launch_at', ['index'], ['token']),
  getLaunch: abi('get_launch', ['token'], [
    'token', 'creator', 'quote', 'pool', 'fee', 'protocolBps', 'creatorBps', 'holderBps', 'burnBps',
    'virtualQuoteLow', 'virtualQuoteHigh', 'gradMcapLow', 'gradMcapHigh', 'createdAt', 'launchIndex',
  ]),
  realQuote: abi('real_quote', [], ['low', 'high']),
  pairsLength: abi('all_pairs_length', [], ['count']),
  pairAt: abi('all_pairs', ['index'], ['pair']),
  token0: abi('token0', [], ['token']),
  token1: abi('token1', [], ['token']),
}

const hex = (value) => '0x' + BigInt(value).toString(16)
const range = (count) => Array.from({ length: Number(count) }, (_, i) => ({ params: [i] }))

async function getPairs() {
  const count = await call({ target: FACTORY, abi: ABIS.pairsLength })
  if (!Number(count)) return []
  const pairs = (await multiCall({ target: FACTORY, abi: ABIS.pairAt, calls: range(count) })).map(hex)
  const token0s = await multiCall({ abi: ABIS.token0, calls: pairs.map((target) => ({ target })) })
  const token1s = await multiCall({ abi: ABIS.token1, calls: pairs.map((target) => ({ target })) })
  return pairs.map((pair, i) => ({ pair, tokens: [hex(token0s[i]), hex(token1s[i])] }))
}

async function tvl(api) {
  // Launch pools: the real quote the curve holds. The virtual starting quote, uncollected fees and the
  // launched coin itself are not counted. The pools have no withdraw function.
  for (const launcher of LAUNCHERS) {
    const count = await call({ target: launcher, abi: ABIS.launchCount })
    if (!Number(count)) continue
    const tokens = await multiCall({ target: launcher, abi: ABIS.launchAt, calls: range(count) })
    const launches = await multiCall({ target: launcher, abi: ABIS.getLaunch, calls: tokens.map((t) => ({ params: [hex(t)] })) })
    const reals = await multiCall({ abi: ABIS.realQuote, calls: launches.map((l) => ({ target: hex(l.pool) })) })
    launches.forEach((launch, i) => {
      if (BigInt(launch.quote) === BigInt(QBYT)) return // own token
      const real = BigInt(reals[i].low) + (BigInt(reals[i].high) << 128n)
      api.add(hex(launch.quote), real.toString())
    })
  }

  // Third-party reserves in factory pairs (excluding QBYT)
  const pairs = await getPairs()
  const tokensAndOwners = pairs.flatMap(({ pair, tokens }) =>
    tokens.filter((t) => BigInt(t) !== BigInt(QBYT)).map((t) => [t, pair])
  )
  if (tokensAndOwners.length) await sumTokens({ api, tokensAndOwners })
}

async function staking(api) {
  // QBYT reserves in factory pairs
  const pairs = await getPairs()
  const tokensAndOwners = pairs.flatMap(({ pair, tokens }) =>
    tokens.filter((t) => BigInt(t) === BigInt(QBYT)).map((t) => [t, pair])
  )
  if (tokensAndOwners.length) await sumTokens({ api, tokensAndOwners })
}

module.exports = {
  methodology: 'Real quote (STRK or another allowed quote, QBYT excluded) held by each Qubyt DEX coin launch pool of launchers v1, v2 and v3 (the virtual starting reserve, uncollected fees and the launched coins are not counted), plus third-party reserves of QubytFactory pairs. QBYT held in QubytFactory pairs is counted under staking.',
  timetravel: false,
  start: '2026-12-11',
  starknet: { tvl, staking },
}
