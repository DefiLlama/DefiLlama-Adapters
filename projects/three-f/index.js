const { getConfig } = require("../helper/cache");

const DEPLOYMENTS_URL = "https://docs.3f.xyz/deployments.json";

const chainIds = {
    ethereum: 1,
    base: 8453,
};

async function getWrappers(chain) {
    const { contracts } = await getConfig("three-f/deployments", DEPLOYMENTS_URL);
    return contracts
        .filter(c => c.chainId === chainIds[chain] && c.layer === "proxy" && c.kind.toLowerCase().includes("wrappedasset"))
        .map(c => c.address);
}

module.exports = {
    methodology: "Value of assets locked inside all wrapper tokens. The wrappers are posted as collateral on Morpho Blue, which counts them too.",
    doublecounted: true,
    start: "2026-04-08",
};

Object.keys(chainIds).forEach(chain => {
    module.exports[chain] = {
        tvl: async (api) => {
            const owners = await getWrappers(chain);
            const tokens = await api.multiCall({ abi: "address:underlying", calls: owners });
            return api.sumTokens({ tokensAndOwners: tokens.map((token, i) => [token, owners[i]]) });
        },
    };
});
