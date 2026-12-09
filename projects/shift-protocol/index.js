// Retain Base extUSD v1 for historical snapshots before the Arc listing.
const extUsdCutover = Date.parse("2026-12-09") / 1000
const extUsdV1 = "0x4cE3ec1b7B4FFb33A0B70c64a0560A3F341AA2E1"
const extUsdV2 = "0x8e05816FfA5a3Db090464cE5d95De608E48c3F7C"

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
      "0x7174f0bD02664BebDB6Aa79a99fAF949570A10bd", // Shift Hibachi Basis USD
    ]
  }, 
}

module.exports = {
  methodology: 'TVL for v1 vaults is calculated by summing total supply of shares distributed to depositors and multiplied by their share price (comprehensive of profit and loss). v2 vaults use totalAssets(). Arc extUSD also includes USDC deposits awaiting settlement.',
  arc: {
    tvl: async (api) => {
      if (api.timestamp < extUsdCutover) return

      // Settlement removes pending assets and mints shares included in totalAssets().
      // Read both at the same block so the settlement is reflected in both or neither.
      await api.getBlock()
      const [asset, totalAssets, pendingDeposits] = await api.batchCall([
        { target: extUsdV2, abi: 'address:asset' },
        { target: extUsdV2, abi: 'uint256:totalAssets' },
        { target: extUsdV2, abi: 'uint256:pendingDepositAssets' },
      ])
      api.add(asset, BigInt(totalAssets) + BigInt(pendingDeposits))
    },
  },
};

Object.keys(config).forEach(chain => {
  const { v1 = [], v2 = [] } = config[chain]
  module.exports[chain] = {
    tvl: async (api) => {
      const v1Vaults = chain === 'base' && api.timestamp < extUsdCutover ? [...v1, extUsdV1] : v1
      if (v1Vaults.length) api.add(v1Vaults, await api.multiCall({ abi: 'erc20:totalSupply', calls: v1Vaults }))
      if (v2.length) await api.erc4626Sum2({ calls: v2 })
    },
  }
})
