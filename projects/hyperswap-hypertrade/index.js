const { getLogs2 } = require('../helper/cache/getLogs')
const { getConnection } = require('../helper/solana')
const { PublicKey } = require('@solana/web3.js')
const { createHash } = require('crypto')
const { default: bs58 } = require('bs58')
const { solana: { SOL } } = require('../helper/coreAssets.json')

// https://hypertrade.me/api/integrations/hypertrade/v1/contracts
// The two event-only factories had no child deployments through each scan start.
// Both deploy a new contract for each market. No historical TVL is exported.
const levels = '0xd05d380dad7b2d614ef66e2a3b39705f5974e247'
const chains = {
  ethereum: {
    exchanges: ['0x0cf4d2cfbe47b867c5733ddc15ee2334cf9249e6'],
    continuous: '0xa72eb9f9bdfb2baadbd397daa3877a9d3ca8f077',
    adaptive: '0x26e41f36e9365511023139f93c8458aabccd3f57', fromBlock: 26737168,
  },
  bsc: {
    exchanges: ['0xfc592f33ea9b6ea75832301fbb24168977726d9a'],
    continuous: '0x53754e285bd726a39a4b427783d6e9e6125320ef',
    adaptive: '0x90c593fad77b7420822f68baa9335e0260823719', fromBlock: 142209985,
  },
  base: {
    exchanges: ['0xed8846e1c2a4b0cd2f96315e02ccc83837fb9164'],
    continuous: '0x327b776d04449d7890b0cab2b0c80625b11acc24',
    adaptive: '0x8d4b2ec5c69b18650f2eeff1ac549500bb3a62cb', fromBlock: 76856749,
  },
  robinhood: {
    exchanges: ['0xb989445444a9acf1c1eb10acb40ec9540beb6d0b', '0xd3c1c99d655350fe3b4033efdfac724aa5335d12'],
    continuous: '0xd3f88b4a50bcc860f4a36537146cb5c6d949361a',
    adaptive: '0x323a19627e7274ffcd660e58d23110e483d2553a', fromBlock: 149188786,
  },
  hyperliquid: {
    exchanges: ['0xa96faeb202827dfb78e077ad3f705175f55da63a'],
    continuous: '0x2e2baab54bbde03045e968f275139788c148c403',
    adaptive: '0x180aca927cd03a4296fd3e5522a1d1ad9202a486', fromBlock: 55210490,
  },
}

async function tvl(api) {
  const { exchanges, continuous, adaptive, fromBlock } = chains[api.chain]
  const [pools, bins, ranges, adaptiveRanges] = await Promise.all([
    Promise.all(exchanges.map(target => api.fetchList({
      target, lengthAbi: 'allPoolsLength', itemAbi: 'function allPools(uint256) view returns (address)',
    }))),
    getLogs2({ api, target: levels, fromBlock, eventAbi: 'event MarketCreated(address indexed base, address indexed quote, address indexed market, bytes32 codeHash)' }),
    getLogs2({ api, target: continuous, fromBlock, eventAbi: 'event Opened(address indexed pool, address indexed x, address indexed y, address founder, uint96 lower, uint96 upper, uint96 start)' }),
    api.fetchList({ target: adaptive, lengthAbi: 'marketCount', itemAbi: 'function markets(uint256) view returns (address)' }),
  ])

  const unique = list => [...new Set(list.map(address => address.toLowerCase()))]
  // Net trading reserves only. Vault balances can also include fees awaiting distribution.
  async function read(calls, abis) {
    if (!calls.length) return
    const [a, b, x, y] = await Promise.all(abis.map(abi => api.multiCall({ abi, calls })))
    calls.forEach((_, i) => {
      const [base, quote] = y ? [x[i], y[i]] : x[i]
      api.add(a[i], base)
      api.add(b[i], quote)
    })
  }
  await read(unique(pools.flat()), ['address:baseToken', 'address:quoteToken', 'function getReserves() view returns (uint256, uint256)'])
  await read(unique(bins.map(b => b.market)), ['address:base', 'address:quote', 'uint256:totalBase', 'uint256:totalQuote'])
  await read(unique([...ranges.map(r => r.pool), ...adaptiveRanges]), ['address:baseToken', 'address:quoteToken', 'uint128:x', 'uint128:y'])
}

const HYPER = '4HR2HvQYUz1ZPWB8WGRjqrUy21H61nQFGZ32hGuhyper'
const launch = new PublicKey('BRfgjxVrhCvypU9qY8tvfk5MmFHt9eTSz7oG4K6zZPFp')
const bins = new PublicKey('HrbZ8GgJUXCjJVFQGRT7giAqo4yiZxLcAo2g5gJDEFF5')
const continuous = new PublicKey('8t1hEN1WrGYUxHPc5RB7pJzWHGPibKpCuzq36Z9ahx9p')
const adaptive = new PublicKey('9KqmAJVBcAdbBpeoWpNb2Rob85SuDECtfNhoEtj5ftQe')

// Use the last signature, including failed transactions, as the exclusive cursor.
async function* levelSignatures(rpc, pubkey) {
  const cursors = new Set()
  let before
  while (true) {
    const page = await rpc.getSignaturesForAddress(pubkey, { before, limit: 50 }, 'finalized')
    if (!page.length) return
    before = page[page.length - 1].signature
    if (!before || cursors.has(before)) throw Error('Invalid price level history cursor')
    cursors.add(before)
    for (const { signature, err } of page) if (!err) yield signature
  }
}

// Price-level accounts only store X, Y and shares. Recover both mints from a
// successful instruction, verifying the PDA against the mints and level price.
async function levelMints(pubkey) {
  const rpc = getConnection()
  for await (const signature of levelSignatures(rpc, pubkey)) {
    const tx = await rpc.getParsedTransaction(signature, { commitment: 'finalized', maxSupportedTransactionVersion: 0 })
    if (!tx?.meta || tx.meta.err) continue
    const inner = tx.meta.innerInstructions?.flatMap(row => row.instructions) || []
    for (const ix of [...tx.transaction.message.instructions, ...inner]) {
      if (!ix.programId.equals(bins) || ix.accounts?.length !== 13 || !ix.accounts[1].equals(pubkey)) continue
      const [, , , a, b] = ix.accounts
      const payload = bs58.decode(ix.data)
      if (payload.length !== 41 || payload[0] > 3) continue
      const price = payload.subarray(1, 9)
      const [key] = PublicKey.findProgramAddressSync([Buffer.from('price-v1'), a.toBuffer(), b.toBuffer(), price], bins)
      if (key.equals(pubkey)) return [a.toBase58(), b.toBase58()]
    }
  }
  throw Error('Unable to verify active HyperSwap price level')
}

async function solanaTvl(api) {
  // Program, account size, discriminator name, first reserve, base mint, quote mint.
  // SOL is native in the direct and graduated SOL pools.
  for (const [program, size, name, offset, mintX, mintY] of [
    [launch, 142, 'PoolAccount', 104, 8, null],
    [launch, 174, 'QuotePoolAccount', 136, 8, 40],
    [launch, 193, 'PublicMarket', 104, 40, 72],
    [continuous, 432, null, 0, 48, 80],
    [adaptive, 784, null, 0, 48, 80],
    [bins, 24, null, 0],
  ]) {
    const filters = [{ dataSize: size }]
    if (name) {
      const bytes = bs58.encode(createHash('sha256').update('account:' + name).digest().subarray(0, 8))
      filters.push({ memcmp: { offset: 0, bytes } })
    }
    const pools = await getConnection().getProgramAccounts(program, { filters, commitment: 'finalized' })
    for (const { pubkey, account: { data } } of pools) {
      const amounts = [data.readBigUInt64LE(offset), data.readBigUInt64LE(offset + 8)]
      if (!amounts[0] && !amounts[1]) continue
      const mint = i => i === null ? SOL : new PublicKey(data.subarray(i, i + 32)).toBase58()
      const tokens = program === bins ? await levelMints(pubkey) : [mint(mintX), mint(mintY)]
      tokens.forEach((token, i) => {
        if (amounts[i] && token !== HYPER) api.add(token, amounts[i].toString())
      })
    }
  }
}

module.exports = {
  timetravel: false,
  methodology: 'Counts net trading reserves in HyperSwap by Hypertrade pools and price ranges. Excludes launch curves, accrued fee liabilities, LP receipts and the native HYPER token. Includes only the SOL side of the direct HYPER/SOL pool.',
  solana: { tvl: solanaTvl },
}
for (const chain of Object.keys(chains)) module.exports[chain] = { tvl }
