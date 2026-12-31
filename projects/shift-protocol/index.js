const extUsdBaseCutoff = Date.parse("2026-12-09") / 1000
const hibaUsdCutoff = Date.parse("2026-12-29") / 1000
const hibaUsd = "0x7174f0bD02664BebDB6Aa79a99fAF949570A10bd" // Shift Hibachi Basis USD
const extUsdV1 = "0x4cE3ec1b7B4FFb33A0B70c64a0560A3F341AA2E1"

const config = {
  ethereum: {
    v2: [
      "0xF4761cC51DC4532b064b7E0Bf0883bcA3F84375e", // shiftEUR
      "0x5F70E536190C15E5959DbFeF2F2632E540da74CD", // risexUSDC
    ],
  },
  base: {
    v1: [
      "0xaf69Bf9ea9E0166498c0502aF5B5945980Ed1E0E", // Shift Paradex Liquid Token
    ]
  }, 
  arbitrum: {
    v1: [
      "0x956bdd9C18B786b082fd50C52722d254f0CB6964", // Shift Lighter LLP Wrapper
      "0x6d7C897cD8B402690C07e7263C9f59B3777ae3c2", // Shift GRVT Hybrid Vault
    ]
  }, 
  arc: {
    v2: [
      "0x8e05816FfA5a3Db090464cE5d95De608E48c3F7C", // extUSD
    ],
  },
}

module.exports = {
  methodology: 'TVL for v1 vaults is calculated by summing total supply of shares distributed to depositors and multiplied by their share price (comprehensive of profit and loss). v2 vaults use totalAssets(). hibaUSD is included before December 29, 2026 UTC.',
};

Object.keys(config).forEach(chain => {
  const { v1 = [], v2 = [] } = config[chain]
  module.exports[chain] = {
    tvl: async (api) => {
      const v1Vaults = [...v1]
      if (chain === 'base' && api.timestamp < extUsdBaseCutoff) v1Vaults.push(extUsdV1)
      if (chain === 'arbitrum' && api.timestamp < hibaUsdCutoff) v1Vaults.push(hibaUsd)
      if (v1Vaults.length) api.add(v1Vaults, await api.multiCall({ abi: 'erc20:totalSupply', calls: v1Vaults }))
      if (v2.length) await api.erc4626Sum2({ calls: v2 })
    },
  }
})
