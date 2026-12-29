const { get } = require('../helper/http')
const { getConnection } = require('../helper/solana')
const { PublicKey } = require('@solana/web3.js')
const { createHash } = require('crypto')
const { default: bs58 } = require('bs58')
const { solana: { SOL } } = require('../helper/coreAssets.json')

// Hypertrade.me. Robinhood also has an active launch on the first exchange.
const exchanges = {
  ethereum: ['0x0cf4d2cfbe47b867c5733ddc15ee2334cf9249e6'],
  bsc: ['0xfc592f33ea9b6ea75832301fbb24168977726d9a'],
  base: ['0xed8846e1c2a4b0cd2f96315e02ccc83837fb9164'],
  robinhood: ['0xb989445444a9acf1c1eb10acb40ec9540beb6d0b', '0xd3c1c99d655350fe3b4033efdfac724aa5335d12'],
  hyperliquid: ['0xa96faeb202827dfb78e077ad3f705175f55da63a'],
}

// Only share in-flight discovery. A fallback to a previous list on outage would omit new curves.
const pending = new Map()
function directory(network) {
  if (!pending.has(network)) {
    const url = 'https://hypertrade.me/api/integrations/hypertrade/v1/' + network + '/tokens'
    pending.set(network, get(url).finally(() => pending.delete(network)))
  }
  return pending.get(network)
}

async function tvl(api) {
  // Discovery only. Each exchange registers a permanent token -> curve mapping.
  const network = api.chain === 'hyperliquid' ? 'hyperevm' : api.chain
  const list = await directory(network)
  if (list?.network !== network || !Array.isArray(list.tokens)) throw Error('Invalid launch directory')
  const seen = new Set()
  const calls = list.tokens.map(({ id, factory }) => {
    const token = id.toLowerCase()
    const target = factory.toLowerCase()
    if (!exchanges[api.chain].includes(target) || !/^0x[0-9a-f]{40}$/.test(token) || seen.has(token))
      throw Error('Unknown or duplicate launch')
    seen.add(token)
    return { target, params: [token] }
  })
  if (!calls.length) return
  const curves = await api.multiCall({ abi: 'function curveForToken(address) view returns (address)', calls })
  curves.forEach((address, i) => {
    if (address.toLowerCase() !== list.tokens[i].openingPair.toLowerCase() || BigInt(address) === 0n)
      throw Error('Unexpected curve address')
  })
  const [quotes, amounts] = await Promise.all(['address:quoteToken', 'uint256:realQuote'].map(abi =>
    api.multiCall({ abi, calls: curves })))
  api.add(quotes, amounts)
}

const program = new PublicKey('BRfgjxVrhCvypU9qY8tvfk5MmFHt9eTSz7oG4K6zZPFp')
const HYPER = '4HR2HvQYUz1ZPWB8WGRjqrUy21H61nQFGZ32hGuhyper'

async function solanaTvl(api) {
  for (const [name, size] of [['CurveAccount', 199], ['QuoteCurveAccount', 264]]) {
    const bytes = bs58.encode(createHash('sha256').update('account:' + name).digest().subarray(0, 8))
    const curves = await getConnection().getProgramAccounts(program, {
      commitment: 'finalized', filters: [{ dataSize: size }, { memcmp: { offset: 0, bytes } }],
    })
    for (const { account: { data } } of curves) {
      // Both layouts start with the same curve state. real_quote excludes fee liabilities.
      const quote = size === 199 ? SOL : new PublicKey(data.subarray(199, 231)).toBase58()
      const amount = data.readBigUInt64LE(160)
      if (data[197] && amount) throw Error('Migrated curve still holds a reserve')
      if (quote !== HYPER && amount) api.add(quote, amount.toString())
    }
  }
}

module.exports = {
  timetravel: false,
  methodology: 'Real quote asset reserves on Hypertrade launch curves, cleared on migration. Excludes virtual liquidity, unissued inventory, fees owed, HYPER and separate HyperSwap pools.',
  solana: { tvl: solanaTvl },
}
for (const chain of Object.keys(exchanges)) module.exports[chain] = { tvl }
