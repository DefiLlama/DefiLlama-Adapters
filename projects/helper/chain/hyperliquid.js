const { post } = require("../http");
const { PromisePool } = require('@supercharge/promise-pool');

const API_URL = 'https://api.hyperliquid.xyz/info';
const HYPERCORE_CONCURRENCY = 5;
const SPOT_META_TTL_MS = 10 * 60_000;

let cachedSpotMetaPromise = null;
let cachedSpotMetaAt = 0;

function getSpotMeta() {
  const now = Date.now();
  if (cachedSpotMetaPromise && now - cachedSpotMetaAt < SPOT_META_TTL_MS) {
    return cachedSpotMetaPromise;
  }
  cachedSpotMetaAt = now;
  cachedSpotMetaPromise = post(API_URL, { type: 'spotMeta' }).catch((e) => {
    cachedSpotMetaPromise = null;
    throw e;
  });
  return cachedSpotMetaPromise;
}

async function getUserStakingSummary(user) {
  const data = await post(API_URL, { type: 'delegatorSummary', user })
  const { delegated, undelegated, totalPendingWithdrawal } = data
  if (delegated === undefined || undelegated === undefined || totalPendingWithdrawal === undefined)
    throw new Error(`Unexpected delegatorSummary response for ${user}: ${JSON.stringify(data)}`)
  return { delegated: +delegated, undelegated: +undelegated, totalPendingWithdrawal: +totalPendingWithdrawal }
}

async function getHypercoreStakedHype(user) {
  const { delegated, undelegated, totalPendingWithdrawal } = await getUserStakingSummary(user)
  return BigInt(Math.round((delegated + undelegated + totalPendingWithdrawal) * 1e18))
}

/**
 * Add a user's HyperCore spot balances to the api.
 *
 * Spot balances live on HyperCore, not the EVM, so no on-chain lookup sees them.
 * spotMeta gives each spot token its EVM twin (`evmContract`) when one exists -
 * that is the address the pricing side knows. HYPE itself has no evmContract
 * (it is the gas token), so it is added as such. Tokens with neither are skipped:
 * they are unpriceable dust here.
 */
async function addHypercoreSpotBalances({ api, owners = [], blacklistedTokens = [] }) {
  if (!owners.length) return
  const addToken = await getCoreTokenAdder({ api, blacklistedTokens })
  const { errors } = await PromisePool
    .withConcurrency(HYPERCORE_CONCURRENCY)
    .for(owners)
    .process(async (user) => {
      const { balances } = await post(API_URL, { type: 'spotClearinghouseState', user })
      for (const { coin, token, total } of balances) addToken(token, +total, coin)
    })
  if (errors.length) throw errors[0]
}

/**
 * Add a user's HyperCore lending positions (supplied minus borrowed, per token) to the api.
 *
 * On a default-mode account, manually supplied tokens leave the spot balance, so
 * spotClearinghouseState no longer shows them. Unified and portfolio-margin accounts
 * already report lent balances in spot state, so those are skipped here.
 */
async function addHypercoreLendingBalances({ api, owners = [], blacklistedTokens = [] }) {
  if (!owners.length) return
  const addToken = await getCoreTokenAdder({ api, blacklistedTokens })
  const { errors } = await PromisePool
    .withConcurrency(HYPERCORE_CONCURRENCY)
    .for(owners)
    .process(async (user) => {
      const mode = await post(API_URL, { type: 'userAbstraction', user })
      if (mode === 'unifiedAccount' || mode === 'portfolioMargin') return
      const { tokenToState } = await post(API_URL, { type: 'borrowLendUserState', user })
      if (!Array.isArray(tokenToState))
        throw new Error(`Unexpected borrowLendUserState response for ${user}`)
      for (const [token, { supply, borrow }] of tokenToState) {
        const supplied = Number(supply?.value)
        const borrowed = Number(borrow?.value)
        if (typeof supply?.value !== 'string' || typeof borrow?.value !== 'string' || !Number.isFinite(supplied) || !Number.isFinite(borrowed))
          throw new Error(`Unexpected borrowLendUserState value for ${user}, token ${token}`)
        addToken(token, supplied - borrowed)
      }
    })
  if (errors.length) throw errors[0]
}

// Returns (token index, amount, coin?) => void, which adds one HyperCore token amount to the api.
async function getCoreTokenAdder({ api, blacklistedTokens = [] }) {
  const { tokens: meta } = await getSpotMeta()
  const tokenById = {}
  meta.forEach(token => tokenById[token.index] = token)
  const blacklist = new Set(blacklistedTokens.map(i => i.toLowerCase()))

  return (token, amount, coin) => {
    if (!amount) return
    const info = tokenById[token]
    if (!info) return
    coin = coin ?? info.name
    if (coin === 'HYPE') {
      api.addGasToken(BigInt(Math.round(amount * 1e18)))
      return
    }
    if (coin === 'USDC') {
      // spotMeta points USDC at its bridge contract, which is not the address
      // the pricing side knows - count it as plain dollars instead
      api.addUSDValue(amount)
      return
    }
    const address = info.evmContract?.address
    if (!address || blacklist.has(address.toLowerCase())) return
    // the EVM twin's decimals are the core token's weiDecimals shifted by the
    // per-token extra the bridge applies
    const decimals = info.weiDecimals + (info.evmContract.evm_extra_wei_decimals ?? 0)
    api.add(address, BigInt(Math.round(amount * 10 ** decimals)))
  }
}

/**
 * Add a user's HyperCore perp margin equity (accountValue, USDC-denominated) to the api.
 *
 * Unified and portfolio-margin accounts report their shared collateral in
 * spotClearinghouseState, so skip perp marginSummary for those modes to avoid
 * double-counting collateral alongside addHypercoreSpotBalances.
 */
async function addHypercorePerpMargin({ api, owners = [] }) {
  if (!owners.length) return
  const { errors } = await PromisePool
    .withConcurrency(HYPERCORE_CONCURRENCY)
    .for(owners)
    .process(async (user) => {
      const mode = await post(API_URL, { type: 'userAbstraction', user })
      if (mode === 'unifiedAccount' || mode === 'portfolioMargin') return
      const { marginSummary } = await post(API_URL, { type: 'clearinghouseState', user })
      const accountValue = +(marginSummary?.accountValue ?? 0)
      if (accountValue) api.addUSDValue(accountValue)
    })
  if (errors.length) throw errors[0]
}

/**
 * Add a user's full HyperCore holdings: spot balances plus perp margin equity.
 */
async function addHypercoreBalances({ api, owners = [], blacklistedTokens = [] }) {
  await Promise.all([
    addHypercoreSpotBalances({ api, owners, blacklistedTokens }),
    addHypercorePerpMargin({ api, owners }),
  ])
}

module.exports = { getUserStakingSummary, getHypercoreStakedHype, addHypercoreSpotBalances, addHypercoreLendingBalances, addHypercorePerpMargin, addHypercoreBalances }
