const { getConfig } = require('../helper/cache')
const { getConnection, sumTokens2 } = require('../helper/solana')
const { PublicKey } = require('@solana/web3.js')
const { createHash } = require('crypto')
const { default: bs58 } = require('bs58')

const exchanges = {
  ethereum: ['0x0cf4d2cfbe47b867c5733ddc15ee2334cf9249e6'],
  bsc: ['0xfc592f33ea9b6ea75832301fbb24168977726d9a'],
  base: ['0xed8846e1c2a4b0cd2f96315e02ccc83837fb9164'],
  robinhood: ['0xb989445444a9acf1c1eb10acb40ec9540beb6d0b', '0xd3c1c99d655350fe3b4033efdfac724aa5335d12'],
  hyperliquid: ['0xa96faeb202827dfb78e077ad3f705175f55da63a'],
}

async function tvl(api) {
  const network = api.chain === 'hyperliquid' ? 'hyperevm' : api.chain
  const list = await getConfig('hypertrade-launchpad/' + network, `https://hypertrade.me/api/integrations/hypertrade/v1/${network}/tokens`)
  const calls = (list?.tokens || [])
    .filter(({ factory }) => exchanges[api.chain].includes(factory?.toLowerCase()))
    .map(({ id, factory }) => ({ target: factory, params: [id] }))
  if (!calls.length) return
  const curves = [...new Set(await api.multiCall({ abi: 'function curveForToken(address) view returns (address)', calls }))]
    .filter(c => c && BigInt(c) !== 0n)
  const quotes = await api.multiCall({ abi: 'address:quoteToken', calls: curves })
  return api.sumTokens({ tokensAndOwners2: [quotes, curves] })
}

const program = new PublicKey('BRfgjxVrhCvypU9qY8tvfk5MmFHt9eTSz7oG4K6zZPFp')
const HYPER = '4HR2HvQYUz1ZPWB8WGRjqrUy21H61nQFGZ32hGuhyper'

async function solanaTvl(api) {
  const solOwners = []
  const tokensAndOwners = []
  for (const [name, size] of [['CurveAccount', 199], ['QuoteCurveAccount', 264]]) {
    const bytes = bs58.encode(createHash('sha256').update('account:' + name).digest().subarray(0, 8))
    const curves = await getConnection().getProgramAccounts(program, {
      commitment: 'finalized',
      filters: [{ dataSize: size }, { memcmp: { offset: 0, bytes } }],
    })
    for (const { pubkey, account: { data } } of curves) {
      if (data[197]) continue
      if (size === 199) solOwners.push(pubkey.toBase58())
      else tokensAndOwners.push([new PublicKey(data.subarray(199, 231)).toBase58(), pubkey.toBase58()])
    }
  }
  return sumTokens2({ api, solOwners, tokensAndOwners, blacklistedTokens: [HYPER] })
}

module.exports = {
  timetravel: false,
  methodology: 'Quote asset balances held by active Hypertrade launchpad bonding curves. Excludes migrated curves, unissued token inventory, HYPER, and separate HyperSwap pools.',
  solana: { tvl: solanaTvl },
}
Object.keys(exchanges).forEach(chain => module.exports[chain] = { tvl })
