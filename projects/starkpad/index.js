const { call, multiCall } = require('../helper/chain/starknet')

// STARKPad bonding-curve pad (pump.fun-style curve on Starknet): https://starkpad.fun
// Mainnet deployment, block 16,440,740: https://voyager.online/contract/0x047736b80d5bc29516bb11bca8a473127510b960606597b2e04d15083ebacc89
const PAD = '0x047736b80d5bc29516bb11bca8a473127510b960606597b2e04d15083ebacc89'
const STARKPAD = '0x039db4cc1c98ebb3e7dbf74b9af26f551a114e8de10dadce764b070386acc779' // the project's own token, never TVL

const abi = (name, inputs, outputs) => ({
  name, type: 'function', customInput: 'address',
  inputs: inputs.map((name) => ({ name, type: 'felt' })),
  outputs: outputs.map((name) => ({ name, type: 'felt' })),
})

const ABIS = {
  tokenCount: abi('token_count', [], ['count']),
  tokenAt: abi('token_at', ['index'], ['token']),
  // Launch struct: only `quote` is read
  getLaunch: abi('get_launch', ['token'], ['exists', 'creator', 'quote']),
  // Curve struct (u256 = low, high)
  getCurve: abi('get_curve', ['token'], [
    'virtualTokenLow', 'virtualTokenHigh', 'virtualQuoteLow', 'virtualQuoteHigh',
    'realTokenLow', 'realTokenHigh', 'realQuoteLow', 'realQuoteHigh',
    'supplyLow', 'supplyHigh', 'complete', 'migrated',
  ]),
}

const hex = (value) => '0x' + BigInt(value).toString(16)
const u256 = (low, high) => BigInt(low) + (BigInt(high) << 128n)

// Quote tokens (STRK) raised on curves that have not migrated yet. At migration every quote token goes into a
// full-range Ekubo position the pad keeps; that liquidity is counted under STARKPad Pools (and by Ekubo).
async function tvl(api) {
  const count = Number(await call({ target: PAD, abi: ABIS.tokenCount }))
  if (!count) return
  const tokens = await multiCall({
    target: PAD, abi: ABIS.tokenAt, calls: Array.from({ length: count }, (_, i) => ({ params: [i] })),
  })
  const calls = tokens.map((token) => ({ params: [hex(token)] }))
  const [launches, curves] = await Promise.all([
    multiCall({ target: PAD, abi: ABIS.getLaunch, calls }),
    multiCall({ target: PAD, abi: ABIS.getCurve, calls }),
  ])
  curves.forEach((curve, i) => {
    if (BigInt(curve.migrated) === 1n) return
    if (BigInt(launches[i].quote) === BigInt(STARKPAD)) return
    api.add(hex(launches[i].quote), u256(curve.realQuoteLow, curve.realQuoteHigh))
  })
}

module.exports = {
  methodology: 'Counts the quote tokens (STRK) raised on STARKPad bonding curves that have not graduated yet, read from each curve\'s real quote reserve. Launched tokens are not counted. Liquidity of graduated tokens and direct launches sits in Ekubo and is counted under STARKPad Pools.',
  timetravel: false,
  start: '2026-10-16',
  starknet: { tvl },
}
