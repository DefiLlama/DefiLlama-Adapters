const sdk = require("@defillama/sdk");
const { fetchURL } = require("../helper/utils");
const { queryContract: queryContractCosmos } = require("../helper/chain/cosmos");
const sui = require("../helper/chain/sui");
const { call } = require("../helper/chain/near");
const { getResource } = require("../helper/chain/aptos");
const { getHederaTokenSupply } = require("../helper/chain/hedera/hederaTokenSupply");
const { getTokenSupplies } = require("../helper/solana");

// KAIO's own API enumerates the live receipt tokens per chain and the fund each
// receipt belongs to (the on-chain NAVPublisher stopped updating in 2025).
// The TVL amount stays on-chain: supply is read from each receipt token contract,
// and the balance is reported under the fund's Ethereum token so DefiLlama's coins
// KAIO price adapter prices it at the fund's current NAV.
const RECEIPTS_API = "https://api.kaio.xyz/api/v1/tvl/receipts";
const ASSETS_API = "https://api.kaio.xyz/api/v1/tvl";

const API_CHAIN_TO_DEFILLAMA = {
  Polygon: "polygon",
  Avalanche: "avax",
  Immutable: "imx",
  XDC: "xdc",
  Mantra: "mantra",
  Injective: "injective",
  Sui: "sui",
  Near: "near",
  Aptos: "aptos",
  Hedera: "hedera",
  Solana: "solana",
  Base: "base",
};

// Receipt tokens bridged to Sei; KAIO's receipts API does not list the bridged side.
const SEI_BRIDGED_TOKENS = [
  {
    address: "0x9E0597F9583B129BD2393F747c396572453bDb51",
    decimals: 18,
    instrumentId:
      "0x3636313431343936306633613839373337393633303932640000000000000000",
  },
  {
    address: "0xaAf737Ccec9Ba1e7Bfc1d3426E9509A9c88D78EE",
    decimals: 18,
    instrumentId:
      "0x3636313431343633306633613839373337393633303932630000000000000000",
  },
  {
    address: "0xA82bF6c49d43A6D5C77F2e5cB6f2b698077D513B",
    decimals: 18,
    instrumentId:
      "0x3636633433643637363564313665353638356639333338340000000000000000",
  },
  {
    address: "0x19411c11Aa345A11a36F73Fb047d3a6527e8a204",
    decimals: 18,
    instrumentId:
      "0x3637313739666237366165623037313161373136386634300000000000000000",
  },
];

let receiptsPromise;
const getReceipts = async () => {
  if (!receiptsPromise) {
    receiptsPromise = fetchURL(RECEIPTS_API).then(({ data }) => data);
  }
  return receiptsPromise;
};

let assetsPromise;
const getAssetsByInstrumentId = async () => {
  if (!assetsPromise) {
    assetsPromise = fetchURL(ASSETS_API).then(({ data }) =>
      Object.fromEntries(
        data.assets.map((asset) => [asset.instrumentId, asset])
      )
    );
  }
  return assetsPromise;
};

const instrumentIdToApiId = (instrumentId) =>
  Buffer.from(instrumentId.replace(/^0x/, ""), "hex")
    .toString("utf8")
    .replace(/\0+$/, "");

async function getRawSupply(chain, asset) {
  if (chain === "solana") {
    const supplies = await getTokenSupplies([asset.address]);
    return supplies[asset.address];
  }
  if (chain === "near") {
    return call(asset.address, "ft_total_supply", {});
  }
  if (chain === "aptos") {
    const supply = await getResource(
      asset.address,
      "0x1::fungible_asset::ConcurrentSupply"
    );
    return supply?.current?.value ?? 0;
  }
  if (chain === "sui") {
    const { supply } = await sui.getTokenSupply(asset.address);
    return supply;
  }
  if (chain === "injective" || chain === "mantra") {
    const supply = await queryContractCosmos({
      contract: asset.address,
      chain,
      data: { token_info: {} },
    });
    return supply?.total_supply ?? 0;
  }
  const { output } = await sdk.api.erc20.totalSupply({
    target: asset.address,
    chain,
  });
  return output;
}

async function getHumanSupply(chain, asset) {
  if (chain === "hedera") {
    // helper already returns the decimal-adjusted supply
    return getHederaTokenSupply(asset.address);
  }
  const rawSupply = await getRawSupply(chain, asset);
  return Number(rawSupply) / 10 ** asset.decimals;
}

async function receiptChainTvl(apiChain) {
  const [{ chains }, assetsByInstrumentId] = await Promise.all([
    getReceipts(),
    getAssetsByInstrumentId(),
  ]);
  const entry = chains.find((chain) => chain.chain === apiChain);
  if (!entry) return {};
  const chain = API_CHAIN_TO_DEFILLAMA[apiChain];
  const balances = {};
  for (const asset of entry.assets) {
    if (!asset.address) continue;
    // report the fund's Ethereum token; the coins KAIO adapter prices it at the fund NAV
    const fund = assetsByInstrumentId[asset.instrumentId];
    if (!fund?.address) continue;
    const supply = await getHumanSupply(chain, asset);
    if (!Number.isFinite(supply) || supply <= 0) continue;
    const balance = supply * 10 ** fund.decimals;
    balances[fund.address] = (balances[fund.address] ?? 0) + balance;
  }
  return balances;
}

async function seiTvl() {
  const assetsByInstrumentId = await getAssetsByInstrumentId();
  const balances = {};
  for (const token of SEI_BRIDGED_TOKENS) {
    const { output } = await sdk.api.erc20.totalSupply({
      target: token.address,
      chain: "sei",
    });
    const fund = assetsByInstrumentId[instrumentIdToApiId(token.instrumentId)];
    if (!output || !fund?.address) continue;
    const balance = (Number(output) / 10 ** token.decimals) * 10 ** fund.decimals;
    balances[fund.address] = (balances[fund.address] ?? 0) + balance;
  }
  return balances;
}

const chainModules = Object.fromEntries(
  Object.entries(API_CHAIN_TO_DEFILLAMA).map(([apiChain, defillamaChain]) => [
    defillamaChain,
    { tvl: () => receiptChainTvl(apiChain) },
  ])
);

module.exports = {
  methodology:
    "TVL is the on-chain supply of KAIO receipt and bridged tokens, valued at each fund's current NAV through DefiLlama's coins KAIO price adapter (the fund token's price). Receipt token addresses come from KAIO's public API because KAIO's on-chain NAVPublisher stopped updating in 2025.",
  ethereum: { tvl: async () => ({}) },
  cardano: { tvl: async () => ({}) },
  ...chainModules,
  sei: { tvl: seiTvl },
};
