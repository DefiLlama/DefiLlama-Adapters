const config = {
  arbitrum: {
    backstopPools: ["0x337B03C2a7482c6eb29d8047eA073119dc68a29A"],
  },
  base: {
    // Crypto Hub + Meme Hub
    backstopPools: [
      "0x50841f086891fe57829ee0a809f8B10174892b69",
      "0xAF60721650ff816d54dc82608486d779F9b35e6b",
    ],
  },
  berachain: {
    backstopPools: ["0xfa158Cf7cD83F418eBD1326121810466972447F6"],
  },
  hyperliquid: {
    // Legacy hub + new HyperEVM hub
    backstopPools: [
      "0x2cD52FF130FD8c4cB1F83c9a179C41FbB06d2363",
      "0x606E1B9C4c8cc076b8e6c869A44984E1Cb05E286",
    ],
  },
  monad: {
    backstopPools: ["0x11B06EF8Adc5ea73841023CB39Be614f471213cc"],
  },
};

Object.keys(config).forEach((chain) => {
  const { backstopPools } = config[chain];

  module.exports[chain] = {
    tvl: async (api) => {
      // Every backstop covers one or more swap pools. Batch the length and
      // item calls for all backstops into a single multicall.
      const backedPools = await api.fetchList({
        lengthAbi: "getBackedPoolCount",
        itemAbi: "getBackedPool",
        targets: backstopPools,
      });

      // The backstop pools hold their own asset as insurance liquidity, while
      // the covered swap pools hold the liquidity of their respective assets.
      const owners = [
        ...new Map(
          [...backstopPools, ...backedPools].map((pool) => [pool.toLowerCase(), pool])
        ).values(),
      ];
      const assets = await api.multiCall({ abi: "address:asset", calls: owners });

      return api.sumTokens({ tokensAndOwners2: [assets, owners] });
    },
  };
});
