const { getLogs2 } = require('../helper/cache/getLogs')
const { getConnection, sumTokens2 } = require('../helper/solana')
const { PublicKey } = require('@solana/web3.js')
const { createHash } = require('crypto')
const { default: bs58 } = require('bs58')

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
  const pools = []
  for (const target of exchanges) {
    pools.push(...await api.fetchList({
      target, lengthAbi: 'allPoolsLength', itemAbi: 'function allPools(uint256) view returns (address)',
    }))
  }
  pools.push(...await api.fetchList({
    target: adaptive, lengthAbi: 'marketCount', itemAbi: 'function markets(uint256) view returns (address)',
  }))

  const bins = await getLogs2({
    api, target: levels, fromBlock,
    eventAbi: 'event MarketCreated(address indexed base, address indexed quote, address indexed market, bytes32 codeHash)',
  })
  const ranges = await getLogs2({
    api, target: continuous, fromBlock,
    eventAbi: 'event Opened(address indexed pool, address indexed x, address indexed y, address founder, uint96 lower, uint96 upper, uint96 start)',
  })

  const ownerTokens = [
    ...bins.map(b => [[b.base, b.quote], b.market]),
    ...ranges.map(r => [[r.x, r.y], r.pool]),
  ]
  const calls = [...new Set(pools.map(a => a.toLowerCase()))]
  if (calls.length) {
    const base = await api.multiCall({ abi: 'address:baseToken', calls })
    const quote = await api.multiCall({ abi: 'address:quoteToken', calls })
    calls.forEach((pool, i) => ownerTokens.push([[base[i], quote[i]], pool]))
  }
  if (ownerTokens.length) return api.sumTokens({ ownerTokens })
}

const HYPER = '4HR2HvQYUz1ZPWB8WGRjqrUy21H61nQFGZ32hGuhyper'
const launch = new PublicKey('BRfgjxVrhCvypU9qY8tvfk5MmFHt9eTSz7oG4K6zZPFp')
const bins = new PublicKey('HrbZ8GgJUXCjJVFQGRT7giAqo4yiZxLcAo2g5gJDEFF5')
const continuous = new PublicKey('8t1hEN1WrGYUxHPc5RB7pJzWHGPibKpCuzq36Z9ahx9p')
const adaptive = new PublicKey('9KqmAJVBcAdbBpeoWpNb2Rob85SuDECtfNhoEtj5ftQe')

async function solanaTvl(api) {
  const owners = []
  const solOwners = []
  // Program, account size, Anchor discriminator name, first reserve offset, holds native SOL.
  for (const [program, size, name, offset, hasSol] of [
    [launch, 142, 'PoolAccount', 104, true],
    [launch, 174, 'QuotePoolAccount', 136, false],
    [launch, 193, 'PublicMarket', 104, false],
    [continuous, 432, null, 0, false],
    [adaptive, 784, null, 0, false],
    [bins, 24, null, 0, false],
  ]) {
    const filters = [{ dataSize: size }]
    if (name) {
      const bytes = bs58.encode(createHash('sha256').update('account:' + name).digest().subarray(0, 8))
      filters.push({ memcmp: { offset: 0, bytes } })
    }
    const pools = await getConnection().getProgramAccounts(program, { filters, commitment: 'finalized' })
    for (const { pubkey, account: { data } } of pools) {
      if (!data.readBigUInt64LE(offset) && !data.readBigUInt64LE(offset + 8)) continue
      const owner = pubkey.toBase58()
      owners.push(owner)
      if (hasSol) solOwners.push(owner)
    }
  }
  return sumTokens2({ api, owners, solOwners, blacklistedTokens: [HYPER] })
}

module.exports = {
  timetravel: false,
  methodology: 'Counts token balances held by HyperSwap by Hypertrade pools and price ranges, including fees held in the vaults and account rent in native SOL pools. Excludes launch curves, LP receipts and HYPER.',
  solana: { tvl: solanaTvl },
}
for (const chain of Object.keys(chains)) module.exports[chain] = { tvl }
