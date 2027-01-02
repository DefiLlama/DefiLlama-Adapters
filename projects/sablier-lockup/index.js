const { isWhitelistedToken } = require('../helper/streamingHelper')
const { request } = require("graphql-request");
const sdk = require("@defillama/sdk");
const { getEnvioChainData } = require('../helper/sablier')

const ENVIO_ENDPOINT = 'https://indexer.hyperindex.xyz/53b7e25/v1/graphql';

// Chains using Envio indexer.
const CHAIN_IDS_ENVIO = {
  abstract: 2741,
  arbitrum: 42161,
  avax: 43114,
  base: 8453,
  berachain: 80094,
  blast: 81457,
  bsc: 56,
  chz: 88888,
  core: 1116,
  ethereum: 1,
  formnetwork: 478,
  xdai: 100,
  hyperliquid: 999,
  lightlink_phoenix: 1890,
  linea: 59144,
  mode: 34443,
  morph: 2818,
  optimism: 10,
  polygon: 137,
  scroll: 534352,
  sonic: 146,
  sophon: 50104,
  sseed: 5330,
  unichain: 130,
  xdc: 50,
  era: 324,
  monad: 143,
};

// Chains that are not using the Envio indexer but using the Graph.
const SUBGRAPH_ENDPOINTS = {
  sei: 'AJU5rBfbuApuJpeZeaz6NYuYnnhAhEy4gFkqsSdAT6xb',
  // iotex: '2P3sxwmcWBjMUv1C79Jh4h6VopBaBZeTocYWDUQqwWFV',
};

const config = {
  ...Object.fromEntries(Object.keys(CHAIN_IDS_ENVIO).map(k => [k, ENVIO_ENDPOINT])),
  ...SUBGRAPH_ENDPOINTS
};

// Tokens whose price feed is too sparse to value reliably: they only show up on the days a price exists, causing spikes
const blacklistedTokens = {
  xdai: [
    '0x0aa1e96d2a46ec6beb2923de1e61addf5f5f1dce', // REG (RealToken Ecosystem Governance), 50M locked, see #21873
  ],
};

const subgraphPayload = `
{
  contracts { id address category }
  assets { id chainId symbol }
}
`

async function getTokensConfig(api, isVesting) {
  const endpoint = config[api.chain];
  if (!endpoint) return { ownerTokens: [] };

  const isSubgraph = !!SUBGRAPH_ENDPOINTS[api.chain];
  const result = isSubgraph
    ? await request(sdk.graph.modifyEndpoint(endpoint), subgraphPayload)
    : await getEnvioChainData('lockup', CHAIN_IDS_ENVIO[api.chain]);

  if (!result) return { ownerTokens: [] };

  const contracts = result.contracts || [];
  const assets = result.assets || [];

  const owners = contracts.map(i => i.address);

  const blacklist = blacklistedTokens[api.chain] || [];
  const tokens = assets
    .filter(asset => isWhitelistedToken(asset.symbol, asset.id, isVesting))
    .map(asset => asset.id.split('-')[2])
    .filter(token => !blacklist.includes(token.toLowerCase()));

  const ownerTokens = owners.map(owner => [tokens, owner]);
  return { ownerTokens };
}

// Tokens deployed after the queried block revert/return empty data on balanceOf; permitFailure skips them
const evmTvl = async (api) => api.sumTokens({ ...(await getTokensConfig(api, false)), permitFailure: true });
const vesting = async (api) => api.sumTokens({ ...(await getTokensConfig(api, true)), permitFailure: true });

const evm = Object.fromEntries(
  Object.keys(config).map(chain => [chain, { tvl: evmTvl, vesting }])
);

evm.formnetwork = {
  tvl: () => ({}),
  vesting: () => ({}),
}

async function solanaTvl() {
  return {}
}

const solana = {
  timetravel: false,
  solana: { tvl: solanaTvl }
};

module.exports = {
  ...evm,
  ...solana
};
