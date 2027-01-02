const sdk = require("@defillama/sdk");
const { transformBalances } = require("../portedTokens");
const { PromisePool } = require("@supercharge/promise-pool");
const { log, sleep } = require("../utils");
const ADDRESSES = require('../coreAssets.json')

const cosmos = sdk.chains.cosmos

// chain -> LCD url (first configured endpoint, `<CHAIN>_LCD` env wins over the sdk defaults).
// Getters keep the historical `endPoints[chain]` string shape while staying env aware.
const endPoints = {}
Object.keys(cosmos.DEFAULT_ENDPOINTS).forEach(chain => {
  Object.defineProperty(endPoints, chain, { enumerable: true, get: () => cosmos.getEndpoint({ chain }) })
})

// NOTE: `block` is accepted for signature compatibility but ignored, as it always was in this helper
// (the legacy `?height=` query param was never honoured by LCDs, and most public nodes are pruned)

// legacy `/wasm/{url}` query (terra classic style), returns the `result` field
async function query(url, block, chain) {
  const res = await cosmos.query({ chain, path: `wasm/${url}` })
  return res?.result
}

async function queryV1Beta1({ chain, paginationKey, block, url, api } = {}) {
  if (api) chain = api.chain
  return cosmos.queryV1Beta1({ chain, url, paginationKey })
}

async function queryV1Beta1V2({ chain, url, limit = 100, block, api, dataKey } = {}) {
  if (api) chain = api.chain
  return cosmos.queryV1Beta1All({ chain, url, dataKey, limit })
}


async function getTokenBalance({ token, owner, block, chain }) {
  let denom = token.native_token?.denom;
  if (denom) return getDenomBalance({ denom, owner, block, chain });
  token = token.token.contract_addr;
  return getBalance({ token, owner, block, chain });
}

function getToken(token) {
  let denom = token.native_token?.denom;
  return denom ? denom : token.token.contract_addr;
}

// cw20 balance as a Number
async function getBalance({ token, owner, block, chain } = {}) {
  const data = await queryContract({
    contract: token,
    block,
    chain,
    data: {
      balance: { address: owner },
    },
  });

  return Number(data.balance);
}

async function sumCW20Tokens({ balances, tokens = [], owner, block, chain, api, } = {}) {
  if (api) {
    if (!chain) chain = api.chain;
    if (!balances) balances = api.getBalances();
  } else {
    if (!balances) balances = {};
  }
  if (!tokens.length) return balances;
  if (tokens.length <= 25) {
    await Promise.all(
      tokens.map(async (token) => {
        const balance = await getBalance({ token, owner, block, chain, });
        sdk.util.sumSingleBalance(balances, token, balance, chain);
      })
    );
  } else {
    const { errors } = await PromisePool.withConcurrency(25)
      .for(tokens)
      .process(async (token) => {
        const balance = await getBalance({ token, owner, block, chain, });
        sdk.util.sumSingleBalance(balances, token, balance, chain);
      });
    if (errors && errors.length) throw errors[0];
  }
  return balances;
}

// native denom balance as a Number (0 when the account does not hold it)
async function getDenomBalance({ denom, owner, block, chain } = {}) {
  const balance = await cosmos.getDenomBalance({ chain, denom, owner })
  return Number(balance);
}

async function getBalance2({ balances = {}, owner, block, chain, tokens, blacklistedTokens, api, } = {}) {
  if (!chain && api) chain = api.chain;
  const data = await cosmos.getBalances({ chain, owner })
  const blacklistSet = blacklistedTokens
    ? (blacklistedTokens instanceof Set ? blacklistedTokens : (blacklistedTokens.length ? new Set(blacklistedTokens) : null))
    : null
  const hasTokenFilter = tokens !== undefined && tokens !== null
  const tokenSet = hasTokenFilter
    ? (tokens instanceof Set ? tokens : new Set(tokens))
    : null
  for (let i = 0; i < data.length; i++) {
    const { denom, amount } = data[i];
    if (blacklistSet?.has(denom)) continue;
    if (tokenSet && !tokenSet.has(denom)) continue;
    if (api) api.add(denom, amount);
    else
      sdk.util.sumSingleBalance(balances, denom.includes('/') ? denom.replaceAll('/', ':') : denom, amount);
  }
  return balances;
}

// LP stuff
async function totalSupply({ token, block, chain } = {}) {
  const data = await cosmos.getTokenInfo({ chain, contract: token })
  return data.total_supply;
}

async function lpMinter({ token, block, chain } = {}) {
  return cosmos.getLpMinter({ chain, token })
}

async function queryContract({ contract, chain, data, api }) {
  if (api) chain = api.chain;
  return cosmos.queryContract({ chain, contract, data })
}

async function queryContractWithRetries({ contract, chain, data }) {
  return cosmos.queryContractWithRetries({ chain, contract, data })
}

async function queryManyContracts({ contracts = [], chain, data, permitFailure = false }) {
  const results = await cosmos.queryManyContracts({ chain, contracts, data, permitFailure, concurrency: 25 })
  return permitFailure ? results.filter(i => i !== undefined) : results
}


async function queryContracts({ chain, codeId, }) {
  return cosmos.queryContracts({ chain, codeId, limit: 100 })
}

function getAssetInfo(asset) {
  return [
    asset.info.native_token?.denom ?? asset.info.token?.contract_addr,
    Number(asset.amount),
  ];
}

async function unwrapLp({ balances = {}, lpBalance, lpToken, block, chain } = {}) {
  const lpBal = Number(lpBalance);
  if (!(lpBal > 0)) return balances;
  const pair = await lpMinter({ token: lpToken, chain, block });
  const { assets, total_share } = await queryContract({ contract: pair, chain, data: { pool: {} } });
  const totalShare = Number(total_share);
  if (!(totalShare > 0)) return balances;
  const [token0, amount0] = getAssetInfo(assets[0]);
  const [token1, amount1] = getAssetInfo(assets[1]);
  sdk.util.sumSingleBalance(balances, token0, (amount0 * lpBal) / totalShare);
  sdk.util.sumSingleBalance(balances, token1, (amount1 * lpBal) / totalShare);
  return balances;
}

async function queryContractStore({
  contract,
  queryParam,
  block,
  chain = false,
}) {
  return cosmos.queryContractStore({ chain, contract, queryParam })
}

async function sumTokens({ balances, owners = [], chain, owner, tokens, blacklistedTokens, api, }) {
  if (api) {
    if (!chain) chain = api.chain;
    if (!balances) balances = api.getBalances();
  } else {
    if (!balances) balances = {};
  }
  if (tokens instanceof Set) {
    if (!tokens.size || (tokens.size === 1 && tokens.has(ADDRESSES.null))) tokens = undefined;
  } else if (!tokens?.length || (tokens.length === 1 && tokens[0] === ADDRESSES.null)) {
    tokens = undefined;
  }
  if (owner) owners = [owner]
  if (!owners.length) return transformBalances(chain, balances);

  const uniqueOwners = owners.length > 1 ? [...new Set(owners)] : owners;
  log(chain, "fetching balances for ", uniqueOwners.length);
  let parallelLimit = 25;
  if (chain === 'osmosis') parallelLimit = 5;

  const tokenSet = tokens ? (tokens instanceof Set ? tokens : new Set(tokens)) : null;
  const blacklistSet = blacklistedTokens
    ? (blacklistedTokens instanceof Set
      ? (blacklistedTokens.size ? blacklistedTokens : null)
      : (blacklistedTokens.length ? new Set(blacklistedTokens) : null))
    : null;

  const { errors } = await PromisePool.withConcurrency(parallelLimit)
    .for(uniqueOwners)
    .process(async (owner, i) => {
      await getBalance2({ balances, owner, chain, tokens: tokenSet, blacklistedTokens: blacklistSet, api, })
      if (chain === 'osmosis' && uniqueOwners.length > 100)
        await sleep(3000)
    });

  if (errors && errors.length) throw errors[0];
  return transformBalances(chain, balances);
}

module.exports = {
  endPoints,
  totalSupply,
  getBalance,
  getBalance2,
  getDenomBalance,
  unwrapLp,
  query,
  queryV1Beta1,
  queryV1Beta1V2,
  queryContractStore,
  queryContract,
  queryManyContracts,
  queryContracts,
  sumTokens,
  getTokenBalance,
  getToken,
  sumCW20Tokens,
  queryContractWithRetries,
};
