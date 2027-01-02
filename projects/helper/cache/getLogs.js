
const { getCache, setCache, } = require('../cache');
const sdk = require('@defillama/sdk');
const ethers = require("ethers")

const cacheFolder = 'logs'

const problematicChainSet = new Set([
  'rbn',
  'cronos_zkevm', // deprecated
])

function compressLogV1(log, txHash, logIdx) {
  const hash = log.hash ?? (txHash !== undefined ? txHash : log.transactionHash)
  const index = log.index ?? (logIdx !== undefined ? logIdx : log.logIndex)
  if (log.topics !== undefined && log.data !== undefined && log.blockNumber !== undefined) {
    return {
      topics: log.topics,
      data: log.data,
      hash,
      index,
      blockNumber: log.blockNumber,
    }
  }
  const compressed = {}
  if (log.topics !== undefined) compressed.topics = log.topics
  if (log.data !== undefined) compressed.data = log.data
  if (hash !== undefined) compressed.hash = hash
  if (index !== undefined) compressed.index = index
  if (log.blockNumber !== undefined) compressed.blockNumber = log.blockNumber
  return compressed
}

async function getLogs({ target,
  topic, keys = [], fromBlock, toBlock, topics,
  api, eventAbi, onlyArgs = false, extraKey, skipCache = false, onlyUseExistingCache = false, customCacheFunction, skipCacheRead = false, compressType, useIndexer = true, }) {
  if (!api) throw new Error('Missing sdk api object!')
  if (!target) throw new Error('Missing target!')
  if (!fromBlock) throw new Error('Missing fromBlock!')
  if (onlyUseExistingCache)
    toBlock = 1e11
  else
    await api.getBlock()

  if (useIndexer === undefined) useIndexer = indexerChains.has(api.chain)

  const block = api.block
  const chain = api.chain ?? 'ethereum'

  if (problematicChainSet.has(chain)) onlyUseExistingCache = true

  // if (chain === 'xlayer') onlyUseExistingCache = true // xlayer rpcs severely limit the number of logs that can be fetched, so we need to use the cache


  if (!toBlock) toBlock = block
  if (!toBlock) throw new Error('Missing toBlock!')

  let iface

  if (eventAbi) {
    iface = new ethers.Interface([eventAbi])
    if (!topics?.length) {
      const fragment = iface.fragments[0]
      topics = undefined
      topic = `${fragment.name}(${fragment.inputs.map(i => i.type).join(',')})`
    }
  }

  target = target.toLowerCase()
  const key = extraKey ? `${chain}/${target}-${extraKey}` : `${chain}/${target}`

  let cache = await _getCache(key)
  let response
  const fetchNewData = (cache.fromBlock && (cache.toBlock + 2) > toBlock) || onlyUseExistingCache

  // if no new data nees to be fetched if the last fetched block is within 2 blocks of the current block
  if (!customCacheFunction && fetchNewData)
    response = cache.logs.filter(i => i.blockNumber < toBlock && i.blockNumber >= fromBlock)
  else
    response = await fetchLogs()

  if (!eventAbi) return response
  if (customCacheFunction) return cache.logs

  return response.map((log) => {
    const res = iface.parseLog(log)
    if (onlyArgs) return res.args
    res.topics = log.topics.map(i => `0x${i.slice(26)}`)
    res.blockNumber = log.blockNumber
    return res
  })

  async function fetchLogs() {
    cache.fromBlock = fromBlock
    fromBlock = cache.toBlock ?? fromBlock

    // remove tuple baseType from type
    // ex: CreateMarket(bytes32,tuple(address,address,address,address,uint256)) -> CreateMarket(bytes32,(address,address,address,address,uint256))
    if (eventAbi) {
      if (!topics?.length) {
        const fragment = iface.fragments[0]
        topic = `${fragment.name}(${fragment.inputs.map(i => i.baseType === 'tuple' ? i.type.replace('tuple', '') : i.type).join(',')})`
      }
    }

    let logs

    if (!useIndexer) {

      logs = (await sdk.api.util.getLogs({
        chain, target, topic, keys, topics, fromBlock, toBlock,
      })).output

    } else {
      // if use indexer flag is enabled, we use the new getLogs method that tries to pull from indexer if it is configured, else from chain rpcs

      logs = await sdk.getEventLogs({
        chain, target, topic, keys, topics, fromBlock, toBlock, skipIndexer: !useIndexer, entireLog: true,
      })

    }


    const shouldCompress = !skipCache && compressType === 'v1'

    if (!customCacheFunction) {
      cache.toBlock = toBlock

      const existingLogs = cache.logs
      const existingLen = existingLogs.length
      const newLen = logs.length
      const mergedLogs = []
      const seenByTx = new Map()

      for (let pass = 0; pass < 2; pass++) {
        const src = pass === 0 ? existingLogs : logs
        const srcLen = pass === 0 ? existingLen : newLen
        for (let i = 0; i < srcLen; i++) {
          const item = src[i]
          if (!item) continue
          const txHash = item.transactionHash ?? item.hash
          const logIdx = item.logIndex ?? item.index
          if (
            (txHash === undefined && !(Object.hasOwn(item, 'transactionHash') || Object.hasOwn(item, 'hash'))) ||
            (logIdx === undefined && !(Object.hasOwn(item, 'logIndex') || Object.hasOwn(item, 'index')))
          ) {
            sdk.log(item, item.logIndex, item.index, item.transactionHash)
            throw new Error('Missing crucial field')
          }
          const prev = seenByTx.get(txHash)
          if (prev === undefined && !seenByTx.has(txHash)) {
            seenByTx.set(txHash, logIdx)
          } else if (prev instanceof Set) {
            if (typeof logIdx === 'number') {
              const key = prev._mixed ? String(logIdx) : logIdx
              if (prev.has(key)) continue
              prev.add(key)
            } else {
              const idxStr = String(logIdx)
              if (prev.has(idxStr)) continue
              if (!prev._mixed) {
                const migrated = new Set()
                migrated._mixed = true
                let isDup = false
                for (const v of prev) {
                  const vs = String(v)
                  if (vs === idxStr) isDup = true
                  migrated.add(vs)
                }
                seenByTx.set(txHash, migrated)
                if (isDup) continue
                migrated.add(idxStr)
              } else {
                prev.add(idxStr)
              }
            }
          } else if (typeof prev === 'number') {
            if (prev === logIdx) continue
            if (typeof logIdx === 'number') {
              const set = new Set()
              set.add(prev)
              set.add(logIdx)
              seenByTx.set(txHash, set)
            } else {
              const prevStr = String(prev)
              const idxStr = String(logIdx)
              if (prevStr === idxStr) continue
              const set = new Set()
              set._mixed = true
              set.add(prevStr)
              set.add(idxStr)
              seenByTx.set(txHash, set)
            }
          } else {
            const prevStr = String(prev)
            const idxStr = String(logIdx)
            if (prevStr === idxStr) continue
            const set = new Set()
            set._mixed = true
            set.add(prevStr)
            set.add(idxStr)
            seenByTx.set(txHash, set)
          }

          mergedLogs.push(shouldCompress ? compressLogV1(item, txHash, logIdx) : item)
        }
      }

      cache.logs = mergedLogs
    } else {
      logs = logs.map(i => iface.parseLog(i))
      if (onlyArgs) logs = logs.map(i => i.args)
      customCacheFunction({ cache, logs })
      cache.toBlock = toBlock
      if (shouldCompress) {
        const cachedLogs = cache.logs
        for (let i = 0; i < cachedLogs.length; i++) {
          const item = cachedLogs[i]
          if (item && typeof item === 'object') cachedLogs[i] = compressLogV1(item)
        }
      }
    }

    if (!skipCache) {
      await _setCache(cacheFolder, key, cache)
    }

    return cache.logs
  }

  async function _setCache(cacheFolder, key, cache) {
    const chunkSize = 1e5
    const allLogs = cache.logs
    const totalLogs = allLogs.length

    // default case if there are less than 100_000 logs
    if (totalLogs < chunkSize) return setCache(cacheFolder, key, cache)

    // write a copy, cache.logs is returned by fetchLogs and must keep all the logs
    await setCache(cacheFolder, key, { ...cache, logs: allLogs.slice(0, chunkSize), hasMore: totalLogs > chunkSize })

    for (let offset = chunkSize, index = 0; offset < totalLogs; offset += chunkSize, index++) {
      const end = offset + chunkSize
      const logs = end < totalLogs ? allLogs.slice(offset, end) : allLogs.slice(offset)
      const chunkKey = `${key}-${index}`
      const hasMore = end < totalLogs
      await setCache(cacheFolder, chunkKey, { logs, hasMore })
      sdk.log(`Saved ${logs.length} logs to cache: ${chunkKey}, has more: ${hasMore}`)
    }
  }

  async function _getCache(key) {
    const defaultRes = {
      logs: [],
      hasMore: false,
    }

    if (skipCache || skipCacheRead) return defaultRes

    let cache = await getCache(cacheFolder, key, { checkIfRecent: true, })
    let hasMore = cache.hasMore
    let index = 0
    let extraChunks = null

    // if there are more than 100_000 logs, we need to fetch them in chunks
    while (hasMore) {
      sdk.log(`Fetching more logs for ${key} from cache: ${index}`)
      const extraLogs = await getCache(cacheFolder, `${key}-${index}`, { checkIfRecent: true, })
      // a missing chunk means the cache is incomplete; refetch everything rather than return partial logs
      if (!Array.isArray(extraLogs.logs)) {
        sdk.log(`Missing log cache chunk ${key}-${index}, refetching from fromBlock`)
        return defaultRes
      }
      if (extraChunks === null) extraChunks = [extraLogs.logs]
      else extraChunks.push(extraLogs.logs)
      index++
      hasMore = extraLogs.hasMore
      sdk.log('Fetching chunk', index - 1, extraLogs.logs.length, 'more logs', extraLogs.hasMore ? 'and more to come' : 'no more logs')
    }

    if (extraChunks !== null) {
      if (!Array.isArray(cache.logs)) {
        return defaultRes
      }
      let totalLength = cache.logs.length
      for (let i = 0; i < extraChunks.length; i++) {
        totalLength += extraChunks[i].length
      }
      const mergedLogs = new Array(totalLength)
      let dest = 0
      for (let i = 0; i < cache.logs.length; i++) {
        mergedLogs[dest++] = cache.logs[i]
      }
      for (let c = 0; c < extraChunks.length; c++) {
        const chunk = extraChunks[c]
        for (let i = 0; i < chunk.length; i++) {
          mergedLogs[dest++] = chunk[i]
        }
      }
      cache.logs = mergedLogs
      sdk.log(cache.logs.length, 'logs fetched from cache')
    }

    // set initial structure if it is missing / reset if from block is moved to something older
    if (!cache.logs || fromBlock < cache.fromBlock) {
      return defaultRes
    }

    return cache
  }
}

const indexerChains = new Set(['monad', 'base', 'unichain', 'bsc', 'xlayer', 'megaeth'])

async function getLogs2({ factory, target, topic, keys = [], fromBlock, toBlock, topics, api, eventAbi, onlyArgs = true, extraKey, skipCache = false, onlyUseExistingCache = false, customCacheFunction, skipCacheRead = false, transform = i => i, compressType, useIndexer, ...rest }) {

  const res = await getLogs({ target: target ?? factory, topic, keys, fromBlock, toBlock, topics, api, eventAbi, onlyArgs, extraKey, skipCache, onlyUseExistingCache, customCacheFunction, skipCacheRead, compressType, useIndexer, ...rest })
  return res.map(transform)
}

module.exports = {
  getLogs,
  getLogs2,
  getAddress: s => "0x" + s.slice(26, 66),
}
