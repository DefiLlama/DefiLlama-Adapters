const { sumTokens2 } = require('./unwrapLPs')
const { getLogs } = require('./cache/getLogs')
const { cachedGraphQuery } = require('./cache')
const { getLowValueCache, sumOwnerTokensLowValue } = require('./cache/lowValue')
const sdk = require('@defillama/sdk')
const { getCoreAssets } = require('./tokenMapping')

const uniswapConfig = {
  eventAbi: 'event PoolCreated(address indexed token0, address indexed token1, uint24 indexed fee, int24 tickSpacing, address pool)',
  topics: ['0x783cca1c0412dd0d695e784568c96da2e9c22ff989357a2e8b1d9b2b4e6b7118'],
}

const algebraConfig = {
  eventAbi: 'event Pool (address indexed token0, address indexed token1, address pool)',
  topics: ['0x91ccaa7a278130b65168c3a0c8d3bcae84cf5e43704342bd3ec0b59e59c036db'],
  // Integral 1.1 to 1.2.2 emit only this for custom-deployer pools, 1.2.3+ emit it next to Pool
  customPoolEventAbi: 'event CustomPool(address indexed deployer, address indexed token0, address indexed token1, address pool)',
}

// pool list from the clickhouse instead of the PoolCreated log cache, balances are still pulled on-chain
// for factories with 100k+ pools, where rewriting the log cache on every run takes longer than the run itself
const poolsSql = `
  SELECT
    concat('0x', substring(topic1, 27)) AS token0,
    concat('0x', substring(topic2, 27)) AS token1,
    concat('0x', substring(data, 91, 40)) AS pool
  FROM evm_indexer.logs
  PREWHERE chain = {chain:UInt64}
    AND short_address = {shortAddress:String}
    AND short_topic0 = {shortTopic0:String}
    AND block_number >= {fromBlock:UInt32}
    AND block_number <= {toBlock:UInt32}
    AND address = {factory:String}
    AND topic0 = {topic0:String}
  GROUP BY token0, token1, pool
  ORDER BY min(block_number) ASC`

async function getPoolsFromIndexer(api, factory, fromBlock, topic0) {
  await api.getBlock()
  factory = factory.toLowerCase()
  return sdk.queryIndexerSql(poolsSql, {
    chain: api.chainId, factory, fromBlock, toBlock: api.block,
    shortAddress: factory.slice(0, 10), topic0, shortTopic0: topic0.slice(0, 10),
  })
}

// for factories flooded with launchpad pools (unpriced token against WETH/stable): read the quote side of every pool,
// and the other side only where the quote balance reaches minQuoteBalances[quoteToken] (raw units)
// the amounts only pick which pools get a second balance call, nothing is valued here
// pools where both tokens are core assets, or neither has a minimum, are always read in full
async function sumAboveQuoteMinimum({ api, target, logs, minQuoteBalances, useLowValueCache, blacklistedTokens = [], blacklistedOwners = [], ...sumOptions }) {
  const minimums = Object.create(null)
  for (const [token, min] of Object.entries(minQuoteBalances)) minimums[token.toLowerCase()] = BigInt(min)
  const coreAssets = new Set(getCoreAssets(api.chain))
  const skipTokens = new Set()
  for (let i = 0; i < blacklistedTokens.length; i++) skipTokens.add(blacklistedTokens[i].toLowerCase())
  const skipOwners = new Set()
  for (let i = 0; i < blacklistedOwners.length; i++) skipOwners.add(blacklistedOwners[i].toLowerCase())

  const hasSkipOwners = skipOwners.size > 0
  const ownerTokens = []
  const gated = []
  for (let i = 0; i < logs.length; i++) {
    const { token0, token1, pool } = logs[i]
    const p = pool.toLowerCase()
    if (hasSkipOwners && skipOwners.has(p)) continue
    const t0 = token0.toLowerCase()
    const t1 = token1.toLowerCase()
    const min0 = minimums[t0]
    const min1 = minimums[t1]
    if (min0 !== undefined && !skipTokens.has(t0) && min1 === undefined && !coreAssets.has(t1)) {
      gated.push({ quote: t0, other: t1, pool: p })
    } else if (min1 !== undefined && !skipTokens.has(t1) && min0 === undefined && !coreAssets.has(t0)) {
      gated.push({ quote: t1, other: t0, pool: p })
    } else {
      ownerTokens.push([[token0, token1], pool])
    }
  }

  if (gated.length) {
    if (useLowValueCache) {
      const lvOpts = typeof useLowValueCache === 'object' ? useLowValueCache : {}
      const freshCount = lvOpts.freshCount ?? 2000
      const groupSize = lvOpts.groupSize ?? 10000
      const checkpointEvery = lvOpts.checkpointEvery ?? 50000
      const lowValue = await getLowValueCache({
        api,
        project: 'univ3',
        key: `${api.chain}-${target.toLowerCase()}-gated`,
        thresholdUSD: lvOpts.thresholdUSD ?? 50,
        recheckSeconds: lvOpts.recheckSeconds,
        checkpointEvery,
      })

      const firstFresh = Math.max(0, gated.length - freshCount)
      let toRead
      if (firstFresh === 0) {
        toRead = gated
      } else {
        const olderPools = new Array(firstFresh)
        for (let i = 0; i < firstFresh; i++) olderPools[i] = gated[i].pool
        const pendingSet = new Set(lowValue.filter(olderPools))
        toRead = []
        for (let i = 0; i < firstFresh; i++) {
          if (pendingSet.has(gated[i].pool)) toRead.push(gated[i])
        }
        for (let i = firstFresh; i < gated.length; i++) toRead.push(gated[i])
      }
      sdk.log(`uniV3Export ${api.chain}: ${gated.length} gated pools, ${gated.length - toRead.length} from low-value cache, ${toRead.length} to read`)

      for (let offset = 0; offset < toRead.length; offset += groupSize) {
        const end = Math.min(offset + groupSize, toRead.length)
        const quoteBalances = await api.multiCall({
          abi: 'erc20:balanceOf',
          calls: toRead.slice(offset, end).map(i => ({ target: i.quote, params: i.pool })),
          permitFailure: true,
        })
        const results = []
        for (let i = offset; i < end; i++) {
          const balance = quoteBalances[i - offset]
          if (balance == null) continue
          const { quote, other, pool } = toRead[i]
          if (BigInt(balance) >= minimums[quote]) ownerTokens.push([[other], pool])
          results.push([pool, { [quote]: balance }])
        }
        if (results.length) await lowValue.record(results)
      }
      await lowValue.save()
    } else {
      const quoteBalances = await api.multiCall({
        abi: 'erc20:balanceOf',
        calls: gated.map(i => ({ target: i.quote, params: i.pool })),
        permitFailure: true,
      })
      for (let i = 0; i < gated.length; i++) {
        const balance = quoteBalances[i]
        if (!balance) continue
        const { quote, other, pool } = gated[i]
        api.add(quote, balance)
        if (BigInt(balance) >= minimums[quote]) ownerTokens.push([[other], pool])
      }
    }
    sdk.log(`uniV3Export ${api.chain}: ${gated.length} pools gated on the quote side, ${ownerTokens.length} pools read in full`)
  }

  return sumTokens2({ api, ownerTokens, blacklistedTokens, blacklistedOwners, ...sumOptions })
}

function uniV3Export(config) {
  const exports = {}

  Object.keys(config).forEach(chain => {
    let { factory: target, fromBlock, topics, eventAbi, isAlgebra, customPools, blacklistedTokens = [], blacklistedOwners = [], permitFailure, sumChunkSize, filterFn, sumChunkSleep, onlyUseExistingCache, extraKey, useIndexerSql, minQuoteBalances, useLowValueCache, } = config[chain]
    if (!topics) topics = isAlgebra ? algebraConfig.topics : uniswapConfig.topics
    if (!eventAbi) eventAbi = isAlgebra ? algebraConfig.eventAbi : uniswapConfig.eventAbi
    const targetLower = target?.toLowerCase()

    exports[chain] = {
      tvl: async (api) => {
        let logs
        let customLogs
        // only for the uniswap PoolCreated layout, the algebra Pool event keeps the pool address elsewhere
        if (useIndexerSql && !isAlgebra) {
          if (sdk.isIndexerSqlEnabled())
            logs = await getPoolsFromIndexer(api, target, fromBlock, topics[0])
          else
            sdk.log(`uniV3Export ${chain}: indexer sql is not configured, falling back to getLogs`)
        }

        if (customPools) {
          if (!logs) {
            [logs, customLogs] = await Promise.all([
              getLogs({
                api,
                target,
                topics,
                fromBlock,
                eventAbi,
                onlyUseExistingCache,
                onlyArgs: true,
                extraKey,
              }),
              getLogs({
                api,
                target,
                fromBlock,
                eventAbi: algebraConfig.customPoolEventAbi,
                onlyUseExistingCache,
                onlyArgs: true,
                extraKey: extraKey ? `${extraKey}-custom-pool` : 'custom-pool',
              }),
            ])
          } else {
            customLogs = await getLogs({
              api,
              target,
              fromBlock,
              eventAbi: algebraConfig.customPoolEventAbi,
              onlyUseExistingCache,
              onlyArgs: true,
              extraKey: extraKey ? `${extraKey}-custom-pool` : 'custom-pool',
            })
          }
          const seen = new Set()
          const deduped = []
          for (let i = 0; i < logs.length; i++) {
            const log = logs[i]
            const key = log.pool.toLowerCase()
            if (!seen.has(key)) {
              seen.add(key)
              deduped.push(log)
            }
          }
          for (let i = 0; i < customLogs.length; i++) {
            const log = customLogs[i]
            const key = log.pool.toLowerCase()
            if (!seen.has(key)) {
              seen.add(key)
              deduped.push(log)
            }
          }
          logs = deduped
        } else if (!logs) {
          logs = await getLogs({
            api,
            target,
            topics,
            fromBlock,
            eventAbi,
            onlyUseExistingCache,
            onlyArgs: true,
            extraKey,
          })
        }

        let effectiveBlacklistedTokens = blacklistedTokens
        if (filterFn) {
          const filtered = await filterFn(api, logs)
          if (filtered?.length) {
            const seenTokens = new Set()
            const merged = []
            for (let i = 0; i < blacklistedTokens.length; i++) {
              const token = blacklistedTokens[i]
              const key = token.toLowerCase()
              if (!seenTokens.has(key)) {
                seenTokens.add(key)
                merged.push(token)
              }
            }
            for (let i = 0; i < filtered.length; i++) {
              const token = filtered[i]
              const key = token.toLowerCase()
              if (!seenTokens.has(key)) {
                seenTokens.add(key)
                merged.push(token)
              }
            }
            effectiveBlacklistedTokens = merged
          }
        }

        if (minQuoteBalances)
          return sumAboveQuoteMinimum({ api, target, logs, minQuoteBalances, useLowValueCache, blacklistedTokens: effectiveBlacklistedTokens, blacklistedOwners, permitFailure: permitFailure ?? logs.length > 2000, sumChunkSize, sumChunkSleep, })

        // useLowValueCache alone: for factories with tens of thousands of pools of which most hold next to nothing.
        // A pool worth under $100 is stored with its priced balances and read again once a week, the rest is read as usual
        if (useLowValueCache) {
          const lvOpts = typeof useLowValueCache === 'object' ? useLowValueCache : {}
          return sumOwnerTokensLowValue({
            api, project: 'univ3', key: `${api.chain}-${targetLower}-pools`, ownerTokens: logs.map(i => [[i.token0, i.token1], i.pool]),
            blacklistedTokens: effectiveBlacklistedTokens, blacklistedOwners, freshCount: lvOpts.freshCount ?? 2000, groupSize: lvOpts.groupSize, thresholdUSD: lvOpts.thresholdUSD, recheckSeconds: lvOpts.recheckSeconds,
          })
        }

        return sumTokens2({ api, ownerTokens: logs.map(i => [[i.token0, i.token1], i.pool]), blacklistedTokens: effectiveBlacklistedTokens, blacklistedOwners, permitFailure: permitFailure ?? logs.length > 2000, sumChunkSize, sumChunkSleep, })
      }
    }
  })


  return exports
}

function uniV3GraphExport({ blacklistedTokens = [], graphURL, name, minTVLUSD = 0, poolName = 'pools', token0Field = 'token0', token1Field = 'token1' }) {
  return async (api) => {
    if (!name) throw new Error('name is required for uniV3GraphExport')
    const size = 1000
    const minTvlFilter = minTVLUSD ? `totalValueLockedUSD_gt: ${minTVLUSD}` : ''

    const graphQueryPagedWithoutBlock = `
    query poolQuery($lastId: String) {
      ${poolName}(first:${size} where: {id_gt: $lastId ${minTvlFilter}}) {
        id
        ${token0Field} { id }
        ${token1Field} { id }
      }
    }
  `
    const pools = (await cachedGraphQuery(name, graphURL, graphQueryPagedWithoutBlock, { api, useBlock: false, fetchById: true, })) ?? []
    const ownerTokens = pools.map(i => [[i[token0Field].id, i[token1Field].id], i.id])
    await sumTokens2({ api, ownerTokens, blacklistedTokens })
  }
}


module.exports = {
  uniV3Export,
  uniV3GraphExport,
}
