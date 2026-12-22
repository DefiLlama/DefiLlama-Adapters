// toncenter / tonapi transport and the address / BoC codec live in @defillama/sdk (`sdk.chains.ton`, which
// paces requests per service and sends TONCENTER_API_KEY / TON_API_KEY); this file keeps the TVL helpers.
const ADDRESSES = require('../coreAssets.json')
const plimit = require('p-limit')
const _rateLimited = plimit(9)
const rateLimited = fn => (...args) => _rateLimited(() => fn(...args))
const { sumTokens2 } = require('../unwrapLPs')
const { getUniqueAddresses, sleep, sliceIntoChunks } = require('../utils')
const { ton } = require('@defillama/sdk').chains

// TON balance in nanoton (string)
async function getTonBalance(addr) {
  return ton.getTonBalance({ address: addr })
}

// { [rawJettonAddress]: { balance, price, decimals } }
async function getJettonBalances(addr) {
  const balances = await ton.getJettonBalances({ address: addr })
  return ton.jettonBalancesByAddress(balances, 'USD')
}

async function _sumTokensAccount({ api, addr, tokens = [], onlyWhitelistedTokens = false, useTonApiForPrices = true, }) {
  if (onlyWhitelistedTokens && tokens.length === 1 && tokens.includes(ADDRESSES.ton.TON)) return;
  const balances = await ton.getJettonBalances({ address: addr })
  await sleep(1000 * (3 * Math.random() + 3))
  tokens = tokens.map((a) => {
    if (a === ADDRESSES.ton.TON) return ADDRESSES.ton.TON
    return ton.normalizeAddress(a)
  })
  balances.forEach(({ balance, price, jetton }) => {
    const address = ton.normalizeAddress(jetton.address)
    if (onlyWhitelistedTokens && !tokens.includes(address)) return;
    if (!useTonApiForPrices) {
      api.add(address, balance)
      return;
    }
    const decimals = jetton.decimals
    price = price?.prices?.USD
    if (!decimals || !price) {
      api.add(address, balance)
      return;
    }
    const bal = balance * price / 10 ** decimals
    api.add('tether', bal, { skipChain: true })
  })
}

async function getTokenRates({ tokens = [] }) {
  return ton.getTokenRates({ tokens, currency: 'usd' })
}

async function getJettonsInfo(tokens) {
  return ton.getJettonsInfo({ addresses: tokens })
}

const sumTokensAccount = rateLimited(_sumTokensAccount)

async function sumTokens({ api, tokens, owners = [], owner, onlyWhitelistedTokens = false, useTonApiForPrices = true, sleepMs }) {
  if (!api) throw new Error('api is required')

  if (owner) owners.push(owner)
  owners = getUniqueAddresses(owners, api.chain)

  if (tokens.includes(ADDRESSES.null)) await addTonBalances({ api, addresses: owners, sleepMs })
  if (onlyWhitelistedTokens && tokens.length === 1 && tokens.includes(ADDRESSES.ton.TON)) return sumTokens2({ api, })

  for (const addr of owners) {
    await sleep(1000 * (3 * Math.random() + 7))
    await sumTokensAccount({ api, addr, tokens, onlyWhitelistedTokens, useTonApiForPrices })
  }
  return sumTokens2({ api, })
}

function sumTokensExport({ ...args }) {
  return (api) => sumTokens({ api, ...args })
}

// runGetMethod; `num` stack entries are parsed as hex numbers, everything else is left raw
async function call({ target, abi, params = [], rawStack = false, }) {
  const stack = await ton.call({ target, method: abi, params, rawStack: true })

  if (rawStack) return stack

  stack.forEach((i, idx) => {
    if (i[0] === 'num') {
      stack[idx] = parseInt(i[1], 16)
    }
  })

  return stack
}

// Historical state at a masterchain block (Toncenter v2 `seqno` queries)
async function getBlockAtTimestamp({ timestamp }) {
  const { number } = await ton.getBlockAtTimestamp({ timestamp })
  return number
}

async function getTonBalanceAt({ address, block }) {
  const res = await ton.toncenterGet({
    path: 'getAddressBalance',
    params: { address, seqno: block, archival: true },
    version: 2,
  })
  if (!res?.ok || res?.result === undefined)
    throw new Error(`toncenter getAddressBalance failed for ${address} at block ${block}`)
  return String(res.result)
}

async function getJettonBalanceAt({ wallet, block }) {
  const res = await ton.toncenterPost({
    path: 'runGetMethod',
    body: { address: wallet, method: 'get_wallet_data', stack: [], seqno: block },
    version: 2,
  })
  if (!res?.ok || res?.result?.exit_code !== 0)
    return '0'
  const stack = res.result.stack
  if (!stack?.length || stack[0][0] !== 'num')
    return '0'
  return ton.decodeStackItem(stack[0]).toString()
}

async function callAtBlock({ target, abi, params = [], block }) {
  const res = await ton.toncenterPost({
    path: 'runGetMethod',
    body: { address: target, method: abi, stack: params, seqno: block },
    version: 2,
  })
  if (!res?.ok || res?.result?.exit_code !== 0) {
    const err = new Error(`Expected a zero exit code, but got ${res?.result?.exit_code} (${abi} on ${target})`)
    err.exitCode = res?.result?.exit_code ?? 'not_ok'
    throw err
  }
  return res.result.stack.map(ton.decodeStackItem)
}

async function addJettonBalances({ api, jettonAddress, addresses, chunkSize = 399, sleepMs = 3000, forceSleep = false }) {
  api.log('Fetching Jetton balances', { jettonAddress, addresses: addresses.length })
  const chunks = sliceIntoChunks(addresses, chunkSize)
  for (const chunk of chunks) {
    const jetton_wallets = await ton.getJettonWallets({ owner: chunk, jetton: jettonAddress })
    jetton_wallets.forEach(({ balance }) => {
      api.add(jettonAddress, balance)
    })
    if (addresses.length > 199 || forceSleep) {
      await sleep(sleepMs)
    }
  }
}

// toncenter sometimes answers a full 1200-address accountStates query with 422 "context deadline exceeded" (its own
// timeout). One such answer used to fail the whole run, so a failed query is retried as two halves, down to
// MIN_ACCOUNT_STATES_CHUNK addresses, before the error is passed on.
const MIN_ACCOUNT_STATES_CHUNK = 150

async function getAccountStates(addresses) {
  try {
    const { accounts } = await ton.toncenterGet({ path: 'accountStates', params: { address: addresses.join(','), include_boc: false } })
    return accounts
  } catch (e) {
    const status = e?.response?.status ?? e?.status
    const msg = String(e?.message ?? e)
    const isSplittable = status === 422 || status === 414 || status === 408 || status === 504
      || /422|414|deadline exceeded|timeout|uri too long/i.test(msg)
    if (!isSplittable || addresses.length <= MIN_ACCOUNT_STATES_CHUNK) throw e
    await sleep(2000)
    const half = Math.ceil(addresses.length / 2)
    const first = await getAccountStates(addresses.slice(0, half))
    const second = await getAccountStates(addresses.slice(half))
    return [...first, ...second]
  }
}

// toncenter v3 accountStates is GET-only and 414s past ~64k url chars: friendly addresses are 48 chars vs 66 raw,
// so 1200 per request fits (raw form caps out around 600). There is no on-chain multicall on TON.
// sleepMs: extra pause between chunks on top of the sdk's per-service pacing; pass 0 for large lists
async function addTonBalances({ api, addresses, sleepMs = 3000, chunkSize = 1200 }) {
  api.log('Fetching TON balances', { addresses: addresses.length })
  addresses = addresses.map(a => {
    try { return ton.normalizeAddress(a) } catch (e) { return a }
  })
  const chunks = sliceIntoChunks(addresses, chunkSize)
  let i = 0
  for (const chunk of chunks) {
    if (i % 50 === 0) api.log('Fetching TON balances', { chunk: i, chunks: chunks.length })
    i++
    const accounts = await getAccountStates(chunk)
    accounts.forEach(({ balance }) => {
      api.add(ADDRESSES.null, balance)
    })
    if (addresses.length > 199 && sleepMs) {
      await sleep(sleepMs)
    }
  }
}

// friendly (bounceable, url-safe) address stored in a base64 BoC `cell` / `slice` stack entry
function processTVMSliceReadAddress(base64String) {
  return ton.readAddressFromSlice(base64String)
}

module.exports = {
  addTonBalances,
  addJettonBalances,
  getTonBalance,
  getTokenRates,
  sumTokens,
  sumTokensExport,
  call,
  callAtBlock,
  getBlockAtTimestamp,
  getJettonBalanceAt,
  getTonBalanceAt,
  getJettonBalances,
  getJettonsInfo,
  rateLimited,
  processTVMSliceReadAddress
}
