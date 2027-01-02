const sdk = require('@defillama/sdk')
const Bucket = "tvl-adapter-cache";
const http = require('./http')
const graphql = require('./utils/graphql')

function getKey(project, chain) {
  return `cache/${project}/${chain}.json`
}

function getFileKey(project, chain) {
  return `${Bucket}/${getKey(project, chain)}`
}

async function getCache(project, chain, { skipCompression } = {}) {
  const Key = getKey(project, chain)
  const fileKey = getFileKey(project, chain)

  try {
    const json = await sdk.cache.readCache(fileKey, { skipCompression, readFromR2Cache: true })
    if (!json || Object.keys(json).length === 0) throw new Error('Invalid data')
    return json
  } catch (e) {
    // sdk.log(e)
    return {}
  }
}

async function setCache(project, chain, cache, { skipCompression } = {}) {
  const Key = getKey(project, chain)

  try {
    await sdk.cache.writeCache(getFileKey(project, chain), cache, {
      skipCompression,
    })
  } catch (e) {
    sdk.log('failed to write data to s3 bucket: ', Key)
    sdk.log(e)
  }
}

// Persistent cache for lookups whose answer never changes once it exists (a pool's asset list,
// the coin behind a wrapped token, ...). `get(key, fetcher)` calls `fetcher` only for keys that
// are not stored yet, `save()` writes the cache back only if something new was fetched.
// Call `save()` in a `finally` so lookups resolved before a failed run are kept.
async function getStaticLookupCache(project, chain) {
  const data = await getCache(project, chain)
  const pending = {}
  let updated = false

  function get(key, fetcher) {
    if (data[key] !== undefined && data[key] !== null) return Promise.resolve(data[key])
    if (!pending[key])
      pending[key] = (async () => {
        const value = await fetcher(key)
        if (value !== undefined && value !== null) {
          data[key] = value
          updated = true
        }
        return value
      })().finally(() => delete pending[key])
    return pending[key]
  }

  async function save() {
    if (!updated) return
    updated = false
    await setCache(project, chain, data)
  }

  return { get, save }
}

const configCache = {}
let lastCacheReset = Date.now()
const cacheResetInterval = 1000 * 30 // 30 seconds

function resetCache() {
  if (Date.now() - lastCacheReset > cacheResetInterval) {
    Object.keys(configCache).forEach(key => delete configCache[key])
    lastCacheReset = Date.now()
  }
}

async function _setCache(project, chain, json) {
  if (!json || json?.error?.message) return;
  const strData = typeof json === 'string' ? json : JSON.stringify(json)
  let isValidData = strData.length > 42
  if (isValidData) // sometimes we get bad data/empty object, we dont overwrite cache with it
    await setCache(project, chain, json)
}

function isHtml(data) {
  return typeof data === 'string' && /^\s*<(!doctype html|html)/i.test(data)
}

async function getConfig(project, endpoint, { fetcher } = {}) {
  resetCache()
  if (!project || (!endpoint && !fetcher)) throw new Error('Missing parameters')
  const key = 'config-cache'
  const cacheKey = getKey(key, project)
  if (!configCache[cacheKey]) configCache[cacheKey] = _getConfig()
  return configCache[cacheKey]

  async function _getConfig() {
    try {
      let json
      if (endpoint) {
        json = await http.get(endpoint)
      } else {
        json = await fetcher()
      }
      if (!json) throw new Error('Invalid data')


      // an html page (parked domain, cloudflare error, etc.) should never replace a non-html cache
      if (isHtml(json)) {
        const currentCache = await getCache(key, project)
        if (!isHtml(currentCache))
          throw new Error('Fetched html config, keeping the old cache: ' + project)
      }

      // check if the the response is a proper json, if not we might have an endpoint issue and we should keep the old cache instead of overwriting it with bad data
      try {
        if (typeof json === 'string') {
          let parsedJson = JSON.parse(json)
        }
      } catch (e) {
        // not json, maybe csv or something else, we just cache it as is
        const currentCache = await getCache(key, project)
        if (typeof currentCache !== 'string' && Object.keys(currentCache).length > 0) {
          sdk.log(project, 'fetched non-json config, but we have valid json cache, so we keep the old cache')
          throw new Error('Fetched non-json config, but we have valid json cache, so we keep the old cache: ' + project)
        }
      }

      await _setCache(key, project, json)
      return json


    } catch (e) {
      // sdk.log(e)
      sdk.log(project, 'tryng to fetch from cache, failed to fetch data from endpoint:', endpoint)
      return getCache(key, project)
    }
  }
}

async function configPost(project, endpoint, data) {
  if (!project || !endpoint) throw new Error('Missing parameters')
  const key = 'config-cache'
  const cacheKey = getKey(key, project)
  if (!configCache[cacheKey]) configCache[cacheKey] = _configPost()
  return configCache[cacheKey]

  async function _configPost() {
    try {
      const json = await http.post(endpoint, data)
      await _setCache(key, project, json)
      return json
    } catch (e) {
      // sdk.log(e)
      sdk.log(project, 'tryng to fetch from cache, failed to fetch data from endpoint:', endpoint)
      return getCache(key, project)
    }
  }
}


async function cachedGraphQuery(project, endpoint, query, { api, useBlock = false, variables = {}, fetchById, safeBlockLimit, headers, validate, } = {}) {
  if (!project || !endpoint) throw new Error('Missing parameters')
  endpoint = sdk.graph.modifyEndpoint(endpoint)
  const key = 'config-cache'
  const cacheKey = getKey(key, project)
  if (!configCache[cacheKey]) configCache[cacheKey] = _cachedGraphQuery()
  return configCache[cacheKey]

  async function _cachedGraphQuery() {
    try {
      let json
      if (useBlock && !variables.block && !fetchById) {
        if (!api) throw new Error('Missing parameters')
        variables.block = await api.getBlock()
      }
      if (!fetchById)
        json = await graphql.request(endpoint, query, { variables, headers })
      else
        json = await graphFetchById({ endpoint, query, params: variables, api, options: { useBlock, safeBlockLimit, headers } })
      if (!json) throw new Error('Empty JSON')
      if (validate) {
        const cachedJson = await getCache(key, project)
        if (!validate(json, cachedJson)) {
          sdk.log(project, 'fetched data failed validation, using cached data from:', endpoint)
          return cachedJson
        }
      }
      await _setCache(key, project, json)
      return json
    } catch (e) {
      // sdk.log(e)
      sdk.log(project, 'trying to fetch from cache, failed to fetch data from endpoint:', endpoint)
      return getCache(key, project)
    }
  }
}


async function graphFetchById({ endpoint, query, params = {}, api, options: { useBlock = false, safeBlockLimit = 500, headers } = {} }) {
  if (useBlock && !params.block)
    params.block = await api.getBlock() - safeBlockLimit
  endpoint = sdk.graph.modifyEndpoint(endpoint)

  let data = []
  let lastId = ""
  let response;
  do {
    const res = await graphql.request(endpoint, query, { variables: { ...params, lastId }, headers })
    Object.keys(res).forEach(key => response = res[key])
    data.push(...response)
    lastId = response[response.length - 1]?.id
    sdk.log(data.length, response.length)
  } while (lastId)
  return data
}


module.exports = {
  getCache, setCache, getConfig, configPost, cachedGraphQuery, graphFetchById, getStaticLookupCache,
}
