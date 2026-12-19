const ADDRESSES = require('../helper/coreAssets.json')
const { getConfig } = require("../helper/cache");

const ZERO_ADDRESS = ADDRESSES.null;

const CHAIN_TO_API_NETWORK = {
  ethereum: "ethereum",
  arbitrum: "arbitrum",
  base: "base",
  avax: "avalanche",
  katana: "katana",
  flare: "flare",
};

const CHAIN_TO_CHAIN_ID = {
  ethereum: 1,
  arbitrum: 42161,
  base: 8453,
  avax: 43114,
  katana: 747474,
  flare: 14,
};

const SPECTRA_API_BASE = "https://api.spectra.finance/v1";
const SPECTRA_V2_HIDDEN_API = "https://api.spectra.finance/v2/metavaults?includeHidden=true";

const getHiddenInfraVaults = async (chainId) => {
  const response = await getConfig(
    "spectra-metavaults-api/v2-hidden",
    SPECTRA_V2_HIDDEN_API
  );
  const metavaults = Array.isArray(response) ? response : response?.data;
  if (!Array.isArray(metavaults)) return [];

  return metavaults
    .filter((mv) => Number(mv.chainId) === chainId && mv.status === "HIDDEN")
    .map((mv) => mv.infraVault);
};

const tvl = async (api) => {
  const network = CHAIN_TO_API_NETWORK[api.chain];
  const chainId = CHAIN_TO_CHAIN_ID[api.chain];
  if (!network || !chainId) return;

  const [metavaults, hiddenInfraVaults] = await Promise.all([
    getConfig(
      `spectra-metavaults-api/${network}`,
      `${SPECTRA_API_BASE}/${network}/metavaults`
    ),
    getHiddenInfraVaults(chainId),
  ]);

  const visibleInfraVaults = Array.isArray(metavaults)
    ? metavaults.map((mv) => mv.infraVault)
    : [];

  const infraVaults = [
    ...new Set(
      [...visibleInfraVaults, ...hiddenInfraVaults]
        .filter((v) => v && v.toLowerCase() !== ZERO_ADDRESS)
        .map((v) => v.toLowerCase())
    ),
  ];
  if (!infraVaults.length) return;

  const [assets, totalAssets] = await Promise.all([
    api.multiCall({
      calls: infraVaults,
      abi: "function asset() view returns (address)",
      permitFailure: true,
    }),
    api.multiCall({
      calls: infraVaults,
      abi: "function totalAssets() view returns (uint256)",
      permitFailure: true,
    }),
  ]);

  assets.forEach((asset, i) => {
    const balance = totalAssets[i];
    if (!asset || asset.toLowerCase() === ZERO_ADDRESS || !balance) return;
    api.add(asset, balance);
  });
};

module.exports = {
  methodology: "TVL is the total value of assets deposited in Spectra MetaVaults.",
  hallmarks: [["2026-02-12", "MetaVaults Launch"]],
};

Object.keys(CHAIN_TO_API_NETWORK).forEach((chain) => {
  module.exports[chain] = { tvl };
});
