const { sumTokens2, nullAddress } = require('../helper/unwrapLPs')
const { post } = require('../helper/http')

// A launch deploys one pool contract that holds the native coins buyers paid in.
// At graduation the pool is emptied into a DEX position, so graduated coins drop
// out by themselves and DEX liquidity is never counted.
const FACTORIES = {
  bsc: ['0x10F7fBf4Af19939667619305F7689f562bbddF33', '0xaF586257CEA6D7D5ccB2C7CEc63B13597F3F692A'],
  base: ['0xfC29Cea0f52Bbb1fc971DD58A034Ff1E9ca36208'],
  polygon: ['0x2b2f76228dab6B8FABCc50E4001775F673dB6897'],
  cronos: ['0x2b2f76228dab6B8FABCc50E4001775F673dB6897'],
}

async function evmTvl(api) {
  const pools = (await Promise.all(FACTORIES[api.chain].map((target) =>
    api.fetchList({ target, lengthAbi: 'uint256:poolsLength', itemAbi: 'function allPools(uint256) view returns (address)' })
  ))).flat()
  return sumTokens2({ api, owners: pools, tokens: [nullAddress] })
}

// WAX: one contract holds every curve; real_wax is what buyers paid in per coin.
const WAX_CONTRACT = 'cryptojarcc1'

async function waxTvl(api) {
  let lower_bound = ''
  do {
    const { rows, more, next_key } = await post('https://wax.greymass.com/v1/chain/get_table_rows', {
      json: true, code: WAX_CONTRACT, scope: WAX_CONTRACT, table: 'pools', limit: 500, lower_bound,
    })
    rows.forEach((r) => api.addCGToken('wax', parseFloat(r.real_wax)))
    lower_bound = more ? next_key : ''
  } while (lower_bound)
}

module.exports = {
  timetravel: false,
  methodology: 'Native coins (BNB, ETH, POL, CRO, WAX) held by the bonding curves of coins that have not graduated. The launched coins themselves and DEX liquidity after graduation are not counted.',
  wax: { tvl: waxTvl },
}
Object.keys(FACTORIES).forEach((chain) => { module.exports[chain] = { tvl: evmTvl } })
