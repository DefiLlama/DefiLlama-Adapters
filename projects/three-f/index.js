// 3F wrapper tokens, from grunt-deployer script/<chain>/deployment.json (W*_PROXY).
// Add new wrappers here when they are deployed.
const wrappers = {
    ethereum: [
        "0x4614F7A56A3Eb83b2Ff9fA4B4b9575B28Fb68644", // wFalconX
        "0x86b495e4Cb00AB18Ad94BFD7920479cC79E8eBFE", // wJAAA
        "0xF458Ad24B1dE7c653e8471efB0b87710b316b7D9", // wUSCC
        "0xB8d692e46D624b3c650282Ed3011Bf6d7B1dB5e8", // wmGLO
    ],
    base: [
        "0x74854B7089281d6e45D33E204854D5bb450687CA", // wFalconX
        "0x53FfDdA59237e950b58B0F0Fd742E83dC0D10d9F", // wmGLO
    ],
};

module.exports = {
    methodology: "Value of assets locked inside all wrapper tokens. The wrappers are posted as collateral on Morpho Blue, which counts them too.",
    doublecounted: true,
    start: "2026-04-08",
};

Object.keys(wrappers).forEach(chain => {
    module.exports[chain] = {
        tvl: async (api) => {
            const owners = wrappers[chain];
            const tokens = await api.multiCall({ abi: "address:underlying", calls: owners });
            return api.sumTokens({ tokensAndOwners: tokens.map((token, i) => [token, owners[i]]) });
        },
    };
});
