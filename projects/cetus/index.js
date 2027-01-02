const ADDRESSES = require('../helper/coreAssets.json')
const { dexExport, getResources } = require('../helper/chain/aptos')
const sui = require('../helper/chain/sui')
const { transformDexBalances } = require('../helper/portedTokens')
const { PromisePool } = require('@supercharge/promise-pool')
const sdk = require('@defillama/sdk')
const { getEnv } = require('../helper/env')
const { getCache, setCache } = require('../helper/cache')
const { getLowValueCache } = require('../helper/cache/lowValue')
const { sliceIntoChunks } = require('../helper/utils')

async function tvl() {
  let data = await getResources('0xa7f01413d33ba919441888637ca1607ca0ddcbfa3c0a9ddea64743aaa560e498')
  const poolAddresses = data.find(i => i.type.includes('::factory::Pools')).data.data.data.map(i => i.value)
  const { results, errors } = await PromisePool
    .withConcurrency(7)
    .for(poolAddresses)
    .process(addPool)
  if (errors && errors.length) throw errors[0]

  return transformDexBalances({ chain: 'aptos', data: results })

  async function addPool(poolAddr) {
    const res = await getResources(poolAddr)
    const val = res.find(i => i.type.includes('::pool::Pool'))
    const [token0, token1] = val.type.split('::pool::Pool<')[1].replace('>', '').split(', ')
    return {
      token0,
      token1,
      token0Bal: val.data.coin_a.value,
      token1Bal: val.data.coin_b.value,
    }
  }
}

async function suiTVL(api) {
  if (!getEnv('IS_RUN_FROM_CUSTOM_JOB')) throw new Error('This job is not meant to be run directly, please use the custom job feature')

  const poolObjectID = '0xf699e7f2276f5c9a75944b37a0c5b5d9ddfd2471bf6242483b03ab2887d198d0'
  const { fields: { list: { fields: listObject } } } = await sui.getObject(poolObjectID)
  const poolIds = await getPoolIds(listObject)

  // ~45k pools, most of them a launch token nobody trades: a pool worth under $100 is stored with its priced
  // balances, counted from the store, and read again once a week (helper/cache/lowValue.js)
  const lowValue = await getLowValueCache({ api, project: 'cetus', key: 'sui-pools', priceKey: token => `sui:${token}`, ignoreUnpriced: true, checkpointEvery: 5000 })
  const pending = lowValue.filter(poolIds)
  sdk.log(`cetus: ${poolIds.length} pools, ${poolIds.length - pending.length} counted from the low-value store, ${pending.length} to read`)
  for (const ids of sliceIntoChunks(pending, 1000)) {
    const pools = await sui.getObjects(ids, { skipLayout: true })
    const results = []
    pools.forEach((pool) => {
      if (!pool?.fields) return
      const [coinA, coinB] = pool.type.replace('>', '').split('<')[1].split(', ')
      results.push([pool.fields.id.id, { [coinA]: pool.fields.coin_a, [coinB]: pool.fields.coin_b }])
    })
    await lowValue.record(results)
  }
  await lowValue.save()
}

// The registry is a linked table that only grows at its tail, and paging all of it is ~950 requests of 48 entries.
// The pool ids are stored with the tail they were read up to, and a run walks back from the current tail to that one:
// one request per new pool. Anything unexpected (no store, a long gap, a size that does not add up) pages it all again.
const MAX_WALK = 300
async function getPoolIds(listObject) {
  const parent = listObject.id.id
  const { tail, poolIds = [] } = await getCache('cetus', 'sui-pool-ids')
  if (tail && poolIds.length) {
    const fresh = []
    let key = listObject.tail
    while (key && key !== tail && fresh.length < MAX_WALK) {
      const node = (await sui.getDynamicFieldObject(parent, key)).fields.value.fields
      fresh.push(node.value.fields.pool_id)
      key = node.prev
    }
    if (key === tail && poolIds.length + fresh.length === +listObject.size) {
      if (!fresh.length) return poolIds
      const all = poolIds.concat(fresh.reverse())
      await setCache('cetus', 'sui-pool-ids', { tail: listObject.tail, poolIds: all })
      return all
    }
  }

  const all = []
  await sui.getDynamicFieldObjects({
    parent,
    skipLayout: true,
    onPage: async (items) => { all.push(...items.map(i => i.fields.value.fields.value.fields.pool_id)) },
  })
  if (all.length === +listObject.size) await setCache('cetus', 'sui-pool-ids', { tail: listObject.tail, poolIds: all })
  return all
}

async function staking(api) {
  const xCetusManager = '0x838b3dbade12b1e602efcaf8c8b818fae643e43176462bf14fd196afa59d1d9d'
  const xCetusManagerInfo  = await sui.getObject(xCetusManager)
  const xCetusPool = {
    type: '0x9e69acc50ca03bc943c4f7c5304c2a6002d507b51c11913b247159c60422c606::xcetus::XcetusManager<0x06864a6f921804860930db6ddbe2e16acdf8504495ea7481637a1c8b9a8fe54b::cetus::CETUS, 0x2::sui::SUI>',
    fields: {
      coin_a: xCetusManagerInfo.fields.treasury.fields.total_supply.fields.value,
      coin_b: '0',
    }
  }
  api.add('0x06864a6f921804860930db6ddbe2e16acdf8504495ea7481637a1c8b9a8fe54b::cetus::CETUS', xCetusPool.fields.coin_a)
  return api.getBalances()
}

module.exports = dexExport({
  account: '0xec42a352cc65eca17a9fa85d0fc602295897ed6b8b8af6a6c79ef490eb8f9eba',
  poolStr: 'amm_swap::Pool<',
  token0Reserve: i => i.data.coin_a.value,
  token1Reserve: i => i.data.coin_b.value,
})

module.exports = {
  aptos: {
    tvl: sdk.util.sumChainTvls([module.exports.aptos.tvl, tvl])
  },
  sui: {
    tvl: suiTVL,
    staking,
  }
}