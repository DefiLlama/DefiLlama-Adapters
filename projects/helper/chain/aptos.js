const sdk = require('@defillama/sdk')
const { PromisePool } = require('@supercharge/promise-pool')

const coreTokensAll = require('../coreAssets.json')
const { transformBalances } = require('../portedTokens')
const { log, getUniqueAddresses, sliceIntoChunks, sleep } = require('../utils')

const aptos = sdk.chains.aptos

const endpoint = () => aptos.getEndpoint({ chain: 'aptos' })
const movementEndpoint = () => aptos.getEndpoint({ chain: 'move' })

const endpointMap = {
  aptos: endpoint,
  move: movementEndpoint,
}

// The public Movement endpoint rate limits (429) for longer than the sdk's own retries last
// (3 attempts, ~1.5s): Meridian AMM and Canopy fail on it in production every day.
// On `move`, a rate limit that outlasts the sdk retries is waited out before giving up.
const MOVE_RATE_LIMIT_WAITS = [3, 6, 9, 12, 15] // seconds

async function withRateLimitRetry(chain, fn) {
  if (chain !== 'move') return fn()
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn()
    } catch (e) {
      if (attempt >= MOVE_RATE_LIMIT_WAITS.length || !sdk.chains.rpc.isRateLimitError(e)) throw e
      await sleep(MOVE_RATE_LIMIT_WAITS[attempt] * 1000)
    }
  }
}

// raw GET against the node, `api` is the path (e.g. `/v1/accounts/0x1/resources`)
async function aQuery(api, chain = 'aptos') {
  return withRateLimitRetry(chain, () => aptos.get({ chain, path: api }))
}

async function getResources(account, chain = 'aptos') {
  return withRateLimitRetry(chain, () => aptos.getResources({ chain, account }))
}

async function getResource(account, key, chain = 'aptos') {
  if (typeof chain !== 'string') chain = 'aptos'
  const data = await withRateLimitRetry(chain, () => aptos.getResource({ chain, account, type: key }))
  if (data === null || data === undefined) throw new Error(`Failed to get resource ${key} of ${account} on ${chain}`)
  return data
}

function dexExport({
  account,
  poolStr,
  token0Reserve = i => i.data.coin_x_reserve.value,
  token1Reserve = i => i.data.coin_y_reserve.value,
  getTokens = i => i.type.split('<')[1].replace('>', '').split(', '),
}) {
  return {
    timetravel: false,
    misrepresentedTokens: true,
    aptos: {
      tvl: async (api) => {
        const chain = api.chain
        const balances = {}
        let pools = await getResources(account, chain)
        pools = pools.filter(i => i.type.includes(poolStr))
        log(`Number of pools: ${pools.length}`)
        const coreTokens = Object.values(coreTokensAll[chain] ?? {})
        pools.forEach(i => {
          const reserve0 = token0Reserve(i)
          const reserve1 = token1Reserve(i)
          const [token0, token1] = getTokens(i)
          const isCoreAsset0 = coreTokens.includes(token0)
          const isCoreAsset1 = coreTokens.includes(token1)
          const nonNeglibleReserves = reserve0 !== '0' && reserve1 !== '0'

          if (isCoreAsset0 && isCoreAsset1) {
            sdk.util.sumSingleBalance(balances, token0, reserve0)
            sdk.util.sumSingleBalance(balances, token1, reserve1)
          } else if (isCoreAsset0) {
            sdk.util.sumSingleBalance(balances, token0, reserve0)
            if (nonNeglibleReserves)
              sdk.util.sumSingleBalance(balances, token0, reserve0)
          } else if (isCoreAsset1) {
            sdk.util.sumSingleBalance(balances, token1, reserve1)
            if (nonNeglibleReserves)
              sdk.util.sumSingleBalance(balances, token1, reserve1)
          }
        })

        return transformBalances(chain, balances)
      }
    }
  }
}

// `/v1/accounts/{account}/balance/{token}` (coin type or fungible asset address)
async function getBalance(account, token, chain = 'aptos') {
  return aptos.get({ chain, path: `/v1/accounts/${account}/balance/${token}` })
}

// The aptoslabs indexer limits anonymous callers to 40000 compute units per 300s per IP ("Per anonymous IP rate
// limit exceeded"). Every indexer query goes through the sdk transport, which sends APTOS_API_KEY when it is set,
// rotates over the indexer endpoints and retries; a rate limit that outlasts those retries is waited out here.
const INDEXER_RATE_LIMIT_WAITS = [10, 20, 40, 80] // seconds

async function withIndexerRetry(fn) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn()
    } catch (e) {
      if (attempt >= INDEXER_RATE_LIMIT_WAITS.length || !sdk.chains.rpc.isRateLimitError(e)) throw e
      await sleep(INDEXER_RATE_LIMIT_WAITS[attempt] * 1000)
    }
  }
}

// GraphQL query against the chain's indexer, returns `data`
async function indexerQuery(query, variables = {}, chain = 'aptos') {
  return withIndexerRetry(() => aptos.indexerQuery({ chain, query, variables }))
}

// The indexer answers at most 100 rows per query whatever `limit` asks for (checked: limit 1000 -> 100 rows), so a
// query without paging silently drops the rest. Filtering on the wanted assets keeps wallets full of airdropped
// tokens from needing dozens of pages.
const INDEXER_PAGE_SIZE = 100
const FA_BALANCES_QUERY = `query SumTokensFaBalances($owners: [String!]!, $tokens: [String!]!, $offset: Int!, $limit: Int!) {
  current_fungible_asset_balances(
    where: { owner_address: { _in: $owners }, asset_type: { _in: $tokens } }
    offset: $offset, limit: $limit, order_by: [{ owner_address: asc }, { asset_type: asc }]
  ) {
    amount
    asset_type
  }
}`

const startOfTodayUtc = () => Math.floor(Date.now() / 86400000) * 86400

// a token (coin module or fungible asset metadata object) that does not exist at the requested
// ledger version — not deployed yet, or an invalid entry like nullAddress — holds no balance there;
// the indexer returns no row for it, so probe each token once per ledger version and skip missing ones.
async function tokenExistsAtVersion({ chain, token, ledgerVersion }) {
  if (aptos.isFungibleAssetAddress(token)) {
    const metadata = await aptos.getResource({ chain, account: token, type: '0x1::fungible_asset::Metadata', ledgerVersion })
    return metadata !== null
  }
  const moduleAddr = token.slice(0, token.indexOf('::'))
  const coinInfo = await aptos.getResource({ chain, account: moduleAddr, type: `0x1::coin::CoinInfo<${token}>`, ledgerVersion })
  return coinInfo !== null
}

async function sumTokensAtTimestamp({ balances, owners, tokens, timestamp, chain }) {
  const ledgerVersion = await aptos.getVersionAtTimestamp({ chain, timestamp })
  const activeTokens = []
  const { errors: tokenErrors } = await PromisePool
    .withConcurrency(5)
    .for(tokens)
    .process(async token => {
      if (await tokenExistsAtVersion({ chain, token, ledgerVersion })) activeTokens.push(token)
    })
  if (tokenErrors && tokenErrors.length) throw tokenErrors[0]
  if (!activeTokens.length) return

  const { errors } = await PromisePool
    .withConcurrency(5)
    .for(owners)
    .process(async owner => {
      for (const token of activeTokens) {
        const amount = await aptos.getBalance({ chain, account: owner, coinType: token, ledgerVersion })
        sdk.util.sumSingleBalance(balances, token, amount)
      }
    })
  if (errors && errors.length) throw errors[0]
}

// `/v1/accounts/{account}/balance/{token}` on the node for every owner and token. Used when the indexer
// is rate limited: the anonymous aptoslabs indexer allows 40000 compute units per 300s per IP, which
// production runs exhaust, and the node (APTOS_RPC) answers the same balances without the GraphQL view.
async function sumTokensFromNode({ balances, owners, tokens, chain }) {
  const { errors } = await PromisePool
    .withConcurrency(5)
    .for(owners)
    .process(async owner => {
      const amounts = await Promise.all(tokens.map(token =>
        aptos.get({ chain, path: `/v1/accounts/${owner}/balance/${token}`, allowNotFound: true })
      ))
      tokens.forEach((token, index) => sdk.util.sumSingleBalance(balances, token, amounts[index] ?? 0))
    })
  if (errors && errors.length) throw errors[0]
}

async function sumTokens({ balances = {}, owners = [], blacklistedTokens = [], tokens = [], api, chain = 'aptos' }) {
  if (api) chain = api.chain
  const uniqueOwners = getUniqueAddresses(owners, true)
  const validTokens = tokens.filter(token => !blacklistedTokens.includes(token));

  // The indexer's `current_fungible_asset_balances` view only returns the latest state, so a run for
  // a past timestamp reads every owner's balances at the ledger version of that timestamp instead.
  let timestamp = api?.timestamp
  if (timestamp instanceof Date) timestamp = Math.floor(timestamp.getTime() / 1000)
  if (typeof timestamp === 'number' && timestamp > 1e12) timestamp = Math.floor(timestamp / 1000)
  if (chain === 'aptos' && timestamp && timestamp < startOfTodayUtc()) {
    if (!uniqueOwners.length || !validTokens.length) return transformBalances(chain, balances)
    await sumTokensAtTimestamp({ balances, owners: uniqueOwners, tokens: validTokens, timestamp, chain })
    return transformBalances(chain, balances)
  }

  // On aptos the indexer's `current_fungible_asset_balances` view returns balances for many owners in
  // a single query (asset_type is the coin type for coin-standard assets, matching the REST /balance result),
  // so we avoid the O(owners * tokens) per-call REST loop. Other chains (e.g. movement) have no such indexer.
  if (chain === 'aptos') {
    if (!validTokens.length) return transformBalances(chain, balances)
    // the indexer stores owners in the 64-hex form; FA asset_types may be queried in short or 64-hex form
    const paddedOwners = [...new Set(uniqueOwners.map(owner => aptos.normalizeAddress(owner)))]
    const queryTokens = [...new Set(validTokens.flatMap(token =>
      token.includes('::') || !/^0x[0-9a-fA-F]+$/.test(token) ? [token] : [token, aptos.normalizeAddress(token)]
    ))]
    const indexerRows = []
    try {
      for (const ownerChunk of sliceIntoChunks(paddedOwners, 50)) {
        // the indexer never returns more than INDEXER_PAGE_SIZE rows, so every chunk is paged until a short page
        for (let offset = 0; ; offset += INDEXER_PAGE_SIZE) {
          const { current_fungible_asset_balances: rows } = await indexerQuery(FA_BALANCES_QUERY, { owners: ownerChunk, tokens: queryTokens, offset, limit: INDEXER_PAGE_SIZE })
          indexerRows.push(...rows)
          if (rows.length < INDEXER_PAGE_SIZE) break
        }
      }
    } catch (e) {
      if (!sdk.chains.rpc.isRateLimitError(e)) throw e
      // the anonymous indexer rate limits production runs; once the retries are exhausted read the
      // same owners and tokens from the node REST API instead of failing the whole chain
      log('aptos indexer is rate limited, reading token balances from the node')
      await sumTokensFromNode({ balances, owners: uniqueOwners, tokens: validTokens, chain })
      return transformBalances(chain, balances)
    }
    indexerRows.forEach(({ amount, asset_type }) => sdk.util.sumSingleBalance(balances, asset_type, amount))
    return transformBalances(chain, balances)
  }

  for (const owner of uniqueOwners) {
    const balancesPerToken = await Promise.all(
        validTokens.map(token => getBalance(owner, token))
    );

    validTokens.forEach((token, index) => {
      sdk.util.sumSingleBalance(balances, token, balancesPerToken[index]);
    });
  }

  return transformBalances(chain, balances)
}

// POST `/v1/tables/{table}/item` with the raw `{ key_type, value_type, key }` body
async function getTableData({ table, data, chain = 'aptos' }) {
  return withRateLimitRetry(chain, () => aptos.post({ chain, path: `/v1/tables/${table}/item`, body: data }))
}

async function function_view({ functionStr, type_arguments = [], args = [], ledgerVersion = undefined, chain = 'aptos' }) {
  const response = await withRateLimitRetry(chain, () => aptos.view({ chain, function: functionStr, typeArguments: type_arguments, args, ledgerVersion }))
  return response.length === 1 ? response[0] : response
}

function hexToString(hexString) {
  return aptos.hexToString(hexString)
}

function sumTokensExport(options) {
  return async (api) => sumTokens({ ...api, api, ...options })
}

// Given a timestamp (Date or unix seconds), returns the last ledger version at or before it.
const timestampToVersion = async (timestamp, minBlock = 0, chain = 'aptos') => {
  if (chain !== 'aptos') throw new Error('Unsupported chain');
  const seconds = timestamp instanceof Date ? Math.floor(timestamp.getTime() / 1000) : Number(timestamp)
  return aptos.getVersionAtTimestamp({ chain, timestamp: seconds, minBlock })
}

module.exports = {
  endpoint: endpoint(),
  endpointMap,
  dexExport,
  aQuery,
  getResources,
  getResource,
  coreTokensAptos: Object.values(coreTokensAll['aptos']),
  sumTokens,
  sumTokensExport,
  getTableData,
  function_view,
  indexerQuery,
  hexToString,
  timestampToVersion
};
