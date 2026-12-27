const { queryV1Beta1, getBalance2 } = require('./helper/chain/cosmos')
const ADDRESSES = require('./helper/coreAssets.json')
const { getLowValueCache } = require('./helper/cache/lowValue')
const { getChainTransform, transformBalances } = require('./helper/portedTokens')
const { sliceIntoChunks, sleep } = require('./helper/utils')
const { PromisePool } = require('@supercharge/promise-pool')

const coreAssets = new Set()
Object.values(ADDRESSES.osmosis).forEach(i => coreAssets.add(i))
Object.values(ADDRESSES.ibc).forEach(i => coreAssets.add('ibc/' + i))

const chain = 'osmosis'

async function tvl(api) {
  // // https://api-osmosis.imperator.co/pools/v2/all?low_liquidity=true
  // https://lcd.osmosis.zone/osmosis/gamm/v1beta1/pools?pagination.limit=100&pagination.count_total=true
  const owners = []
  const blacklistedTokens = new Set()

  const { pools } = await queryV1Beta1({ chain, url: '/poolmanager/v1beta1/all-pools' })

  pools.forEach((i) => {
    const poolId = i?.total_shares?.denom
    if (poolId) blacklistedTokens.add(poolId)
    if (i.address) blacklistedTokens.add(i.address)
    if (i.contract_address) blacklistedTokens.add(i.contract_address)
  })

  pools.forEach((i) => {
    switch (i['@type']) {
      case '/osmosis.gamm.poolmodels.stableswap.v1beta1.Pool':
        i.pool_liquidity.forEach(i => !blacklistedTokens.has(i.denom) && api.add(i.denom, i.amount))
        break;
      case '/osmosis.gamm.v1beta1.Pool': addDefaultPoolData(i); break;
      case '/osmosis.concentratedliquidity.v1beta1.Pool': addCLPool(i); break;
      case '/osmosis.cosmwasmpool.v1beta1.CosmWasmPool': break;
      default: throw new Error('Unknown pool type' + i['@type'])
    }
  })

  // A concentrated liquidity pool does not report its reserves, so each one is a bank query for the pool address, and
  // most of the ~650 hold next to nothing. A pool worth less than $100 is stored with its balances, counted from the
  // store, and read again once a week (helper/cache/lowValue.js). A denom with no price counts as $0 there and stays in
  // the stored balances: a third of the pools hold one, and would otherwise be read on every run.
  const blacklist = [...blacklistedTokens]
  const lowValue = await getLowValueCache({ api, project: 'osmosis-dex', key: 'cl-pools', priceKey: getChainTransform(chain), checkpointEvery: 100, ignoreUnpriced: true, keepUnpriced: true })
  const pending = lowValue.filter(owners)
  for (const group of sliceIntoChunks(pending, 50)) {
    const results = []
    const { errors } = await PromisePool.withConcurrency(5).for(group).process(async (owner) => {
      const held = {}
      await getBalance2({ api: { add: (denom, amount) => { held[denom] = amount } }, owner, chain, blacklistedTokens: blacklist, })
      results.push([owner, held])
      if (pending.length > 100) await sleep(3000) // the public lcd rate limits long bursts
    })
    if (errors.length) throw errors[0]
    await lowValue.record(results)
  }
  await lowValue.save()
  return transformBalances(chain, api.getBalances())

  function addCLPool(i) {
    owners.push(i.address)
  }

  function addDefaultPoolData(i) {
    const coreData = i.pool_assets.find(i => coreAssets.has(i.token.denom))

    i.pool_assets.forEach(i => {
      if (blacklistedTokens.has(i.token.denom)) return;
      if (!coreAssets.has(i.token.denom) && coreData) {
        api.add(coreData.token.denom, coreData.token.amount)
        return;
      } else if (!coreAssets.has(i.token.denom)) {
        api.add(i.token.denom, i.token.amount)
        return;
      }
      api.add(i.token.denom, i.token.amount)
    })
  }
}



module.exports = {
  misrepresentedTokens: true,
  methodology: "Counts the liquidity on all AMM pools",
  osmosis: {
    tvl
  }
}