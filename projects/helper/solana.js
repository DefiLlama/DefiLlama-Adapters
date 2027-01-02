const ADDRESSES = require('./coreAssets.json')
const http = require('./http')
const { transformBalances: transformBalancesOrig, transformDexBalances, } = require('./portedTokens.js')
const { getUniqueAddresses } = require('./tokenMapping')
const { Connection, PublicKey, Keypair, } = require("@solana/web3.js")
const { AnchorProvider: Provider, Wallet, } = require("@project-serum/anchor");
const { sleep, sliceIntoChunks, log, } = require('./utils')
const { decodeAccount } = require('./utils/solana/layout')
const { queryAllium } = require('./allium');

const sdk = require('@defillama/sdk');
const { svm, rpc: sdkRpc } = sdk.chains
const { endpointMap, endpoint } = require('./svmChainConfig.js')
// const { addRaydiumPositions } = require('../krystal/solana.js')

/** Address of the SPL Token program */
const TOKEN_PROGRAM_ID = new PublicKey(svm.TOKEN_PROGRAM_ID)

/** Address of the SPL Token 2022 program */
const TOKEN_2022_PROGRAM_ID = new PublicKey(svm.TOKEN_2022_PROGRAM_ID)

/** Address of the SPL Associated Token Account program */
const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey(svm.ASSOCIATED_TOKEN_PROGRAM_ID)

const blacklistedTokens_default = [
  'CowKesoLUaHSbAMaUxJUj7eodHHsaLsS65cy8NFyRDGP',
  '674PmuiDtgKx3uKuJ1B16f9m5L84eFvNwj3xDMvHcbo7', // $WOOD
  'SNSNkV9zfG5ZKWQs6x4hxvBRV6s8SqMfSGCtECDvdMd', // SNS
  'A7rqejP8LKN8syXMr4tvcKjs2iJ4WtZjXNs1e6qP3m9g', // ZION
  '2HeykdKjzHKGm2LKHw8pDYwjKPiFEoXAz74dirhUgQvq', // SAO
  'EP2aYBDD4WvdhnwWLUMyqU69g1ePtEjgYK6qyEAFCHTx', //KRILL
  'C5xtJBKm24WTt3JiXrvguv7vHCe7CknDB7PNabp4eYX6', //TINY
  '5fTwKZP2AK39LtFN9Ayppu6hdCVKfMGVm79F2EgHCtsi', //WHEY
  'EtQE3GREPyFBCU3yUXc5nWs3wRtLYuMmtKAFAvXD1yuR', // BITCOIN CAT
  '7SaitRVfcP3b3KVSGHfamhznJornMXAefXByXstYhTys', // SASHA CAT
]

const whitelistedTokens = {
  solana: [
    ...(Object.values(ADDRESSES.solana)),
    '72puLt71H93Z9CzHuBRTwFpL4TG3WZUhnoCC7p8gxigu', // USDGO
  ]
}

const trustedTokensCache = {}

async function getTrustedTokenSet(chain) {
  if (!trustedTokensCache[chain]) {
    trustedTokensCache[chain] = _getTrustedTokenSet(chain).catch(e => {
      delete trustedTokensCache[chain]
      throw e
    })
  }
  return trustedTokensCache[chain]

  async function _getTrustedTokenSet(chain) {
    const data = await sdk.cache.readExpiringJsonCache(`trustedTokens-${chain}`)
    if (data) return new Set((data || []).concat(whitelistedTokens[chain] || []))
    const urls = {
      solana: 'https://raw.githubusercontent.com/solana-labs/token-list/main/src/tokens/solana.tokenlist.json',
    }
    if (!urls[chain]) {
      return new Set(whitelistedTokens[chain] || [])
    }
    const [res, cgTokens] = await Promise.all([
      http.get(urls[chain]),
      http.get('https://api.coingecko.com/api/v3/coins/list?include_platform=true'),
    ])
    const cgChainTokens = []
    for (let i = 0; i < cgTokens.length; i++) {
      const addr = cgTokens[i].platforms?.[chain]
      if (addr) cgChainTokens.push(addr)
    }
    await sdk.cache.writeCache(`trustedTokens/res-${chain}`, { tokenList: res.tokens, cgChainTokens }, { skipCompression: true, })

    const srcTokens = res.tokens
    const wlTokens = whitelistedTokens[chain] || []
    const tokens = new Array(srcTokens.length + cgChainTokens.length + wlTokens.length)
    let k = 0
    for (let i = 0; i < srcTokens.length; i++) tokens[k++] = srcTokens[i].address
    for (let i = 0; i < cgChainTokens.length; i++) tokens[k++] = cgChainTokens[i]
    for (let i = 0; i < wlTokens.length; i++) tokens[k++] = wlTokens[i]
    await sdk.cache.writeExpiringJsonCache(`trustedTokens-${chain}`, tokens, {}) // 1 day by default
    return new Set(tokens)
  }
}

let connection = {}
let provider = {}


function getConnection(chain = 'solana') {
  if (!connection[chain]) connection[chain] = new Connection(endpointMap[chain](true))
  return connection[chain]
}

function getProvider(chain = 'solana') {
  if (!provider[chain]) {
    const dummy_keypair = Keypair.generate();
    const wallet = new Wallet(dummy_keypair);

    provider[chain] = new Provider(getConnection(chain), wallet)
  }
  return provider[chain]
}

// PublicKey | string -> base58 string
const toAddress = (i) => typeof i === 'string' ? i : i.toString()

// sdk `getAccounts` (base64 payload) -> web3.js AccountInfo shape so `decodeAccount(layout, info)` and
// `info.data.readBigUInt64LE(...)` callers keep working
function toWeb3AccountInfo(info) {
  if (!info) return null
  let data = info.data
  if (Array.isArray(data)) data = data[1] === 'base58' ? Buffer.from(svm.base58Decode(data[0])) : Buffer.from(data[0], 'base64')
  else if (typeof data === 'string') data = Buffer.from(data, 'base64')
  return {
    data,
    owner: new PublicKey(info.owner),
    lamports: info.lamports,
    executable: info.executable,
    rentEpoch: info.rentEpoch,
    space: info.space ?? data?.length,
  }
}

function getAssociatedTokenAddress(mint, owner, programId = TOKEN_PROGRAM_ID, associatedTokenProgramId = ASSOCIATED_TOKEN_PROGRAM_ID) {
  return svm.getAssociatedTokenAddress({
    mint: toAddress(mint),
    owner: toAddress(owner),
    programId: toAddress(programId),
    associatedTokenProgramId: toAddress(associatedTokenProgramId),
  })
}


async function getTokenSupplies(tokens, { api } = {}) {
  const sleepTime = 200
  tokens = tokens.map(toAddress)
  const supplies = await svm.getTokenSupplies({ chain: 'solana', tokens, chunkSize: 99, concurrency: 1, sleepTime, allowError: true })
  const response = {}
  supplies.forEach((data, idx) => {
    if (!data) {
      sdk.log(`Invalid account: ${tokens[idx]}`)
      return;
    }
    response[tokens[idx]] = data.amount
    if (api) api.add(tokens[idx], data.amount)
  })
  return response
}

async function getTokenAccountBalances(tokenAccounts, { individual = false, allowError = false, chain = 'solana' } = {}) {
  const sleepTime = 200
  log('total token accounts: ', tokenAccounts.length, 'sleepTime: ', sleepTime)
  tokenAccounts = tokenAccounts.map(toAddress)
  const res = await svm.getTokenAccountBalances({ chain, tokenAccounts, individual, allowError, chunkSize: 99, concurrency: 1, sleepTime })
  if (individual) return res.map(({ mint, amount }) => ({ mint, amount }))
  const balances = {}
  Object.entries(res).forEach(([mint, amount]) => sdk.util.sumSingleBalance(balances, mint, amount))
  return balances
}

async function getMultipleAccounts(accountsArray, { api } = {}) {
  const chain = api?.chain ?? 'solana'
  if (!accountsArray.length) return []
  const accounts = accountsArray.map(toAddress)
  const infos = await svm.getAccounts({ chain, accounts, chunkSize: 99, concurrency: 1 })
  return infos.map(toWeb3AccountInfo)
}

function exportDexTVL(DEX_PROGRAM_ID, getTokenAccounts, chain = 'solana', { coreTokens } = {}) {
  return async () => {
    if (!getTokenAccounts) getTokenAccounts = _getTokenAccounts

    const tokenAccounts = await getTokenAccounts(chain)

    const chunks = sliceIntoChunks(tokenAccounts, 99)
    const results = []
    for (const chunk of chunks)
      results.push(...await getTokenAccountBalances(chunk, { individual: true, chain, allowError: true, }))

    const data = []
    for (let i = 0; i < results.length; i = i + 2) {
      const tokenA = results[i]
      const tokenB = results[i + 1]
      data.push({ token0: tokenA.mint, token0Bal: tokenA.amount, token1: tokenB.mint, token1Bal: tokenB.amount, })
    }

    return transformDexBalances({ chain, data, blacklistedTokens: blacklistedTokens_default, coreTokens })
  }

  async function _getTokenAccounts() {
    const connection = getConnection()

    const programPublicKey = new PublicKey(DEX_PROGRAM_ID)
    const programAccounts = await connection.getParsedProgramAccounts(programPublicKey);
    const tokenAccounts = []

    programAccounts.forEach((account) => {
      if (DEX_PROGRAM_ID === '9W959DqEETiGZocYWCQPaJ6sBmUzgfxXfqGeTEdp3aQP' && account.account.space < 324) {
        return;
      }
      const tokenSwap = decodeAccount('tokenSwap', account.account);
      tokenAccounts.push(tokenSwap.tokenAccountA.toString())
      tokenAccounts.push(tokenSwap.tokenAccountB.toString())
    });

    return tokenAccounts
  }
}

function sumTokensExport({ tokenAccounts, owner, owners, tokens, solOwners, blacklistedTokens, allowError, tokensAndOwners, onlyTrustedTokens, ...rest }) {
  return (api) => sumTokens2({ api, chain: api.chain, tokenAccounts, owner, owners, tokens, solOwners, blacklistedTokens, allowError, tokensAndOwners, onlyTrustedTokens, ...rest })
}

function getEndpoint(chain) {
  return endpointMap[chain]()
}

const getUniqStartOfTodayTimestamp = (date = new Date()) => {
  var date_utc = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds()
  );
  var startOfDay = new Date(date_utc);
  var timestamp = startOfDay.getTime() / 1000;
  return Math.floor(timestamp / 86400) * 86400;
};

// most getTokenAccountsByOwner calls a chain's RPC accepts in one JSON-RPC batch (default: 99 per chunk).
// mainnetbeta-rpc.eclipse.xyz answers 403 Forbidden to a batch of 8, a batch of 6 goes through
const OWNER_QUERY_BATCH_LIMIT = { eclipse: 6 }

async function sumTokens2({
  api,
  balances,
  tokensAndOwners = [],
  tokens = [],
  owners = [],
  owner,
  tokenAccounts = [],
  solOwners = [],
  blacklistedTokens = [],
  allowError = false,
  computeTokenAccount = false,
  includeStakedSol = false,
  chain = 'solana',
  onlyTrustedTokens = false,
}) {

  if (api) chain = api.chain

  // Route to Allium-based historical path when api.timestamp is before today (UTC)
  if (api && api.timestamp && (chain === 'solana' || !chain) && api.timestamp < getUniqStartOfTodayTimestamp()) {
    return sumTokens2_historical({
      api, balances, tokensAndOwners, tokens, owners, owner,
      tokenAccounts, solOwners, blacklistedTokens, allowError,
      computeTokenAccount, includeStakedSol, chain, onlyTrustedTokens,
    });
  }

  if (!balances) {
    if (api) balances = api.getBalances()
    else balances = {}
  }

  if (includeStakedSol) {
    let stakeOwners = solOwners.length ? solOwners : owners.length ? owners : owner ? [owner] : []
    stakeOwners = getUniqueAddresses(stakeOwners, chain)
    for (let i = 0; i < stakeOwners.length; i++) {
      const staked = await getStakedSol(stakeOwners[i])
      if (i < stakeOwners.length - 1) await sleep(2000)
      sdk.util.sumSingleBalance(balances, `solana:${ADDRESSES.solana.SOL}`, staked)
    }
  }

  const endpoints = svm.getEndpoints({ chain })
  const blacklistSet = new Set(blacklistedTokens)
  for (let i = 0; i < blacklistedTokens_default.length; i++) blacklistSet.add(blacklistedTokens_default[i])

  if (!tokensAndOwners.length) {
    if (owner) {
      tokensAndOwners = new Array(tokens.length)
      for (let i = 0; i < tokens.length; i++) tokensAndOwners[i] = [tokens[i], owner]
    }
    if (owners.length) {
      tokensAndOwners = new Array(tokens.length * owners.length)
      let k = 0
      for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i]
        for (let j = 0; j < owners.length; j++) tokensAndOwners[k++] = [token, owners[j]]
      }
    }
  }
  if (!tokensAndOwners.length) {
    const _owners = getUniqueAddresses([...owners, owner].filter(i => i), chain)

    if (_owners.length) {
      let trustedTokenSet = null
      if (onlyTrustedTokens) {
        trustedTokenSet = await getTrustedTokenSet(chain)
      }

      const data = await getOwnerAllAccounts(_owners)
      const tokenBalances = {}
      for (let i = 0; i < data.length; i++) {
        const item = data[i]
        if (blacklistSet.has(item.mint) || +item.amount < 1e6 || (trustedTokenSet !== null && !trustedTokenSet.has(item.mint))) continue
        sdk.util.sumSingleBalance(tokenBalances, item.mint, item.amount)
      }
      transformBalances({ tokenBalances, balances, chain, })
    }
  }

  if (tokensAndOwners.length) {
    let filtered = []
    for (let i = 0; i < tokensAndOwners.length; i++) {
      const pair = tokensAndOwners[i]
      if (!blacklistSet.has(pair[0])) filtered.push(pair)
    }
    tokensAndOwners = filtered
  }

  if (computeTokenAccount) {
    const computedTokenAccounts = computeTokenAccounts(tokensAndOwners)
    tokenAccounts = tokenAccounts.length ? tokenAccounts.concat(computedTokenAccounts) : computedTokenAccounts
  } else if (tokensAndOwners.length) {
    tokensAndOwners = getUnique(tokensAndOwners)
    log('total balance queries: ', tokensAndOwners.length)
    await runInChunks(tokensAndOwners, async (chunk) => {
      const tokenBalances = await getTokenBalances(chunk)
      transformBalances({ tokenBalances, balances, chain, })
    }, { sleepTime: 400, chunkSize: OWNER_QUERY_BATCH_LIMIT[chain] })
  }

  if (tokenAccounts.length) {
    tokenAccounts = getUniqueAddresses(tokenAccounts, chain)

    const tokenBalances = await getTokenAccountBalances(tokenAccounts, { allowError, chain })
    transformBalances({ tokenBalances, balances, chain, })
  }

  if (solOwners.length) {
    const solBalance = await getSolBalances(solOwners)
    sdk.util.sumSingleBalance(balances, `${chain}:` + ADDRESSES.solana.SOL, solBalance)
  }

  for (const token of blacklistSet) delete balances[`${chain}:` + token]

  return balances

  function getUnique(tokensAndOwners) {
    const byToken = new Map()
    for (let i = 0; i < tokensAndOwners.length; i++) {
      const pair = tokensAndOwners[i]
      const token = typeof pair[0] === 'string' ? pair[0] : (pair[0] == null ? '' : toAddress(pair[0]))
      const account = typeof pair[1] === 'string' ? pair[1] : (pair[1] == null ? '' : toAddress(pair[1]))
      let owners = byToken.get(token)
      if (owners === undefined) {
        byToken.set(token, new Set([account]))
      } else {
        owners.add(account)
      }
    }
    let total = 0
    for (const owners of byToken.values()) total += owners.size
    const out = new Array(total)
    let idx = 0
    for (const [token, owners] of byToken) {
      for (const account of owners) {
        out[idx++] = [token, account]
      }
    }
    return out
  }

  // one JSON-RPC batch per chunk of owners, both the Token and Token-2022 programs are queried
  // (USDTb and other newer tokens use Token-2022)
  async function getOwnerAllAccounts(owners) {
    sdk.log('fetching sol token balances for', owners.length, 'owners', chain,)
    // two calls per owner, so half the batch limit
    const chunkSize = OWNER_QUERY_BATCH_LIMIT[chain] && Math.floor(OWNER_QUERY_BATCH_LIMIT[chain] / 2)
    return runInChunks(owners, async (chunk) => {
      const calls = new Array(chunk.length * 2)
      for (let i = 0; i < chunk.length; i++) {
        const owner = chunk[i]
        calls[i * 2] = formOwnerBalanceQuery(owner, svm.TOKEN_PROGRAM_ID)
        calls[i * 2 + 1] = formOwnerBalanceQuery(owner, svm.TOKEN_2022_PROGRAM_ID)
      }
      const results = await sdkRpc.jsonRpcBatch(calls, { chain, endpoints, permitFailure: true })
      let totalLen = 0
      for (let i = 0; i < results.length; i++) {
        const vals = results[i]?.value
        if (vals) totalLen += vals.length
      }
      const parsed = new Array(totalLen)
      let k = 0
      for (let i = 0; i < results.length; i++) {
        const vals = results[i]?.value
        if (!vals) continue
        for (let j = 0; j < vals.length; j++) {
          const item = vals[j]
          const info = item.account.data.parsed.info
          const ta = info.tokenAmount
          parsed[k++] = {
            account: item.pubkey,
            mint: info.mint,
            amount: ta.amount,
            uiAmount: ta.uiAmount,
            decimals: ta.decimals,
          }
        }
      }
      return parsed
    }, { chunkSize })
  }

  function formOwnerBalanceQuery(owner, programId) {
    return {
      method: "getTokenAccountsByOwner",
      params: [
        toAddress(owner),
        { programId: String(programId) },
        { encoding: "jsonParsed", },
      ],
    }
  }

  async function getSolBalances(accounts) {
    const lamports = await svm.getBalances({ chain, accounts: accounts.map(toAddress) })
    return lamports.reduce((a, b) => a + +b, 0)
  }

  function computeTokenAccounts(tokensAndOwners) {
    const out = new Array(tokensAndOwners.length)
    for (let i = 0; i < tokensAndOwners.length; i++) {
      const pair = tokensAndOwners[i]
      out[i] = getAssociatedTokenAddress(pair[0], pair[1])
    }
    return out
  }

  async function getTokenBalances(tokensAndAccounts) {
    const calls = tokensAndAccounts.map(([token, account]) => formTokenBalanceQuery(token, account))
    const results = await sdkRpc.jsonRpcBatch(calls, { chain, endpoints, permitFailure: true })
    const balances = {}
    results.forEach((res) => {
      const value = res?.value
      if (!value) return;
      value.forEach(({ account: { data: { parsed: { info: { mint, tokenAmount: { amount } } } } } }) => {
        sdk.util.sumSingleBalance(balances, mint, amount)
      })
    })
    return balances

    function formTokenBalanceQuery(token, account) {
      return {
        method: "getTokenAccountsByOwner",
        params: [
          toAddress(account),
          { mint: toAddress(token), },
          { encoding: "jsonParsed", },
        ],
      }
    }
  }
}

function escapeSqlString(s) {
  if (typeof s !== 'string') return '';
  return s.replace(/'/g, "''");
}

function sqlInList(arr) {
  return arr.map(a => `'${escapeSqlString(a)}'`).join(', ');
}

/**
 * Historical version of sumTokens2 using Allium solana.assets.balances_daily.
 * Same params as sumTokens2 plus a required `date` (YYYY-MM-DD).
 * Uses Allium for balance lookups; RPC only for includeStakedSol.
 */
async function sumTokens2_historical({
  api,
  balances,
  tokensAndOwners = [],
  tokens = [],
  owners = [],
  owner,
  tokenAccounts = [],
  solOwners = [],
  blacklistedTokens = [],
  allowError = false,
  computeTokenAccount = false,
  includeStakedSol = false,
  chain = 'solana',
  onlyTrustedTokens = false,
}) {
  const date = new Date(api.timestamp * 1000).toISOString().slice(0, 10);
  if (!date) throw new Error('sumTokens2_historical requires a date (YYYY-MM-DD)');
  sdk.log('sumTokens2: using historical Allium path for date', date);
  if (includeStakedSol) throw new Error('includeStakedSol is not supported for historical backfilling (RPC-only)');

  if (api) chain = api.chain;
  if (!balances) {
    if (api) balances = api.getBalances();
    else balances = {};
  }

  const blacklistSet = new Set(blacklistedTokens);
  for (let i = 0; i < blacklistedTokens_default.length; i++) blacklistSet.add(blacklistedTokens_default[i]);

  // Build tokensAndOwners from tokens × owner(s) if not provided
  if (!tokensAndOwners.length) {
    if (owner) {
      tokensAndOwners = new Array(tokens.length);
      for (let i = 0; i < tokens.length; i++) tokensAndOwners[i] = [tokens[i], owner];
    }
    if (owners.length) {
      tokensAndOwners = new Array(tokens.length * owners.length);
      let k = 0;
      for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i];
        for (let j = 0; j < owners.length; j++) tokensAndOwners[k++] = [token, owners[j]];
      }
    }
  }

  const hadTokensAndOwners = tokensAndOwners.length > 0;
  if (hadTokensAndOwners) {
    const filtered = [];
    for (let i = 0; i < tokensAndOwners.length; i++) {
      const pair = tokensAndOwners[i];
      const token = toAddress(pair[0]);
      if (blacklistSet.has(token)) continue;
      filtered.push([token, toAddress(pair[1])]);
    }
    tokensAndOwners = filtered;
  }

  // Resolve computeTokenAccount → derive token accounts (without mutating caller array or spreading onto stack)
  if (computeTokenAccount && tokensAndOwners.length) {
    const computedAccounts = new Array(tokensAndOwners.length);
    for (let i = 0; i < tokensAndOwners.length; i++) {
      computedAccounts[i] = getAssociatedTokenAddress(tokensAndOwners[i][0], tokensAndOwners[i][1]);
    }
    tokenAccounts = tokenAccounts.length ? tokenAccounts.concat(computedAccounts) : computedAccounts;
    tokensAndOwners = [];
  }

  // Collect all addresses/token_accounts to query, then filter locally
  const allAddresses = new Set();
  const allTokenAccounts = new Set();

  // Gather addresses from owners (only when tokensAndOwners wasn't specified, matching live sumTokens2),
  // tokensAndOwners, and solOwners
  const _owners = !hadTokensAndOwners ? getUniqueAddresses([...owners, owner].filter(i => i), chain) : [];
  for (let i = 0; i < _owners.length; i++) allAddresses.add(_owners[i]);

  for (let i = 0; i < tokensAndOwners.length; i++) {
    allAddresses.add(tokensAndOwners[i][1]);
  }

  const solOwnersList = solOwners.length ? getUniqueAddresses(solOwners, chain) : [];
  for (let i = 0; i < solOwnersList.length; i++) allAddresses.add(solOwnersList[i]);

  // Gather token_accounts
  if (tokenAccounts.length) {
    getUniqueAddresses(tokenAccounts, chain).forEach(a => allTokenAccounts.add(a));
  }

  const addressList = [...allAddresses];
  const tokenAccountList = [...allTokenAccounts];

  // Build a simple Allium query: fetch all rows for date + addresses/token_accounts
  // Note: Native SOL has token_account = NULL, so we filter by address for SOL
  let sql = '';
  if (addressList.length || tokenAccountList.length) {
    const dateCondition = `date = '${escapeSqlString(date)}'`;

    if (addressList.length && tokenAccountList.length) {
      // Both address (for SOL + SPL) and token_account (for SPL only)
      sql = `
        SELECT address, token_account, mint, raw_amount
        FROM solana.assets.balances_daily
        WHERE ${dateCondition}
          AND (address IN (${sqlInList(addressList)}) OR token_account IN (${sqlInList(tokenAccountList)}))
          AND raw_amount > 0`.trim();
    } else if (addressList.length) {
      // address only (covers both SOL and SPL)
      sql = `
        SELECT address, token_account, mint, raw_amount
        FROM solana.assets.balances_daily
        WHERE ${dateCondition}
          AND address IN (${sqlInList(addressList)})
          AND raw_amount > 0`.trim();
    } else if (tokenAccountList.length) {
      // token_account only (SPL tokens only; won't include SOL since SOL has NULL token_account)
      sql = `
        SELECT address, token_account, mint, raw_amount
        FROM solana.assets.balances_daily
        WHERE ${dateCondition}
          AND token_account IN (${sqlInList(tokenAccountList)})
          AND raw_amount > 0`.trim();
    }
  }

  if (sql) {
    sdk.log('sumTokens2_historical: running Allium query for date', date);
    const rows = await queryAllium(sql);

    if (!Array.isArray(rows)) {
      sdk.log('sumTokens2_historical: Allium query returned non-array result', { date, rowsType: typeof rows, rows });
    } else {
      // Prepare filters
      let trustedTokenSet = null;
      if (onlyTrustedTokens) {
        trustedTokenSet = await getTrustedTokenSet(chain);
      }

      const tokensAndOwnersMap = new Map();
      if (tokensAndOwners.length) {
        for (let i = 0; i < tokensAndOwners.length; i++) {
          const token = tokensAndOwners[i][0];
          const ownerAddr = tokensAndOwners[i][1];
          let set = tokensAndOwnersMap.get(token);
          if (set === undefined) {
            tokensAndOwnersMap.set(token, new Set([ownerAddr]));
          } else {
            set.add(ownerAddr);
          }
        }
      }

      const ownersSet = _owners.length ? new Set(_owners) : null;
      const tokenAccountsSet = tokenAccountList.length ? new Set(tokenAccountList) : null;
      const solOwnersSet = solOwnersList.length ? new Set(solOwnersList) : null;
      const solMint = ADDRESSES.solana.SOL;

      const tokenBalances = {};

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const mint = row.mint;
        const isSol = mint === solMint;

        // Blacklist
        if (blacklistSet.has(mint)) continue;

        // onlyTrustedTokens (SOL is always trusted)
        if (trustedTokenSet !== null && !isSol && !trustedTokenSet.has(mint)) continue;

        const address = row.address;
        const tokenAccount = row.token_account;

        // Determine if this row matches our criteria
        let matched = false;

        // Path 1: owners without tokensAndOwners (all tokens for those owners)
        if (ownersSet !== null && !tokensAndOwners.length && ownersSet.has(address)) {
          matched = true;
        }

        // Path 2: tokensAndOwners (specific mint + owner pairs)
        if (!matched && tokensAndOwners.length) {
          const ownersForMint = tokensAndOwnersMap.get(mint);
          if (ownersForMint !== undefined && ownersForMint.has(address)) {
            matched = true;
          }
        }

        // Path 3: tokenAccounts (SPL only; native SOL has token_account = null)
        if (!matched && tokenAccount && tokenAccountsSet !== null && tokenAccountsSet.has(tokenAccount)) {
          matched = true;
        }

        // Path 4: solOwners (native SOL only)
        if (!matched && isSol && solOwnersSet !== null && solOwnersSet.has(address)) {
          matched = true;
        }

        if (matched) {
          // Normalize SOL mint to the canonical address
          const normalizedMint = isSol ? solMint : mint;
          sdk.util.sumSingleBalance(tokenBalances, normalizedMint, String(row.raw_amount));
        }
      }

      transformBalances({ tokenBalances, balances, chain });
    }
  }

  for (const token of blacklistSet) delete balances[`${chain}:` + token];

  return balances;
}

function transformBalances({ tokenBalances, balances = {}, chain = 'solana' }) {
  transformBalancesOrig(chain, tokenBalances)
  for (const token in tokenBalances) {
    if (Object.hasOwn(tokenBalances, token))
      sdk.util.sumSingleBalance(balances, token, tokenBalances[token])
  }
  return balances
}

function readBigUInt64LE(buffer, offset) {
  return svm.readBigUInt64LE(buffer, offset)
}

async function getStakedSol(solAddress, api) {
  const totalStakedSol = await svm.getStakedSol({ chain: 'solana', address: toAddress(solAddress) })
  if (api) {
    api.add(ADDRESSES.solana.SOL, totalStakedSol)
    return api
  }
  return totalStakedSol
}

async function getSolBalanceFromStakePool(address, api) {
  const totalLamports = await svm.getSolBalanceFromStakePool({ chain: 'solana', address: toAddress(address) })
  return api.add(ADDRESSES.solana.SOL, +totalLamports)
}

// sequential chunked runner; results of every chunk are concatenated and flattened one level
async function runInChunks(inputs, fn, { chunkSize = 99, sleepTime } = {}) {
  const results = await sdkRpc.runInChunks(inputs, async (chunk) => (await fn(chunk)) ?? [], { chunkSize, concurrency: 1, sleepTime })
  return results.flat()
}

function i80f48ToNumber(i80f48) {
  return svm.i80f48ToNumber(i80f48)
}

module.exports = {
  endpoint: endpoint(),
  getMultipleAccounts,
  exportDexTVL,
  getProvider,
  getConnection,
  sumTokens2,
  sumTokensExport,
  transformBalances,
  readBigUInt64LE,
  decodeAccount,
  blacklistedTokens_default,
  getStakedSol,
  getSolBalanceFromStakePool,
  getTokenSupplies,
  TOKEN_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_2022_PROGRAM_ID,
  getAssociatedTokenAddress,
  i80f48ToNumber,
  runInChunks,
  getTokenAccountBalances,
  // addRaydiumPositions,
};
