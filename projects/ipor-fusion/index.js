const { getConfig } = require('../helper/cache')
const { getUniqueAddresses } = require('../helper/utils')
const { netCrossHoldings } = require('../helper/curators')

async function tvl(api) {
  const config = await getConfig('ipor/fusion-vaults', 'https://api.ipor.io/v2/fusion/vaults')
  // guard against a malformed API response: missing/null vault list or records without a string address
  const vaults = Array.isArray(config.vaults) ? config.vaults : []

  // dedupe by address - the API can list the same vault twice
  const calls = getUniqueAddresses(vaults
    .filter(v => v && typeof v.address === 'string' && v.chainId === api.chainId)
    .map(v => v.address))

  // permitFailure so vaults not yet deployed at a historical block are skipped instead of throwing
  await api.erc4626Sum2({ calls, permitFailure: true })
  // Fusion vaults can hold shares of other listed Fusion vaults; count that capital once
  const supplies = await api.multiCall({ abi: 'uint256:totalSupply', calls, permitFailure: true })
  const active = calls.filter((_, i) => supplies[i] && BigInt(supplies[i]) > 0n)
  await netCrossHoldings(api, active, active)
  return api.getBalances()
}

module.exports = {
  methodology: `Counts the tokens deposited into Fusion Vaults. Shares of listed Fusion vaults held by other listed vaults are counted once.`,
  hallmarks: [
    ["2024-09-30", "Fusion Vaults Rollout"],
    ["2025-10-24", "Fusion Points Program Launch"],
    ["2025-11-04", "xUSD Depeg DeFi Contagion"]
  ],
  ethereum: { tvl },
  arbitrum: { tvl },
  base: { tvl },
  unichain: { tvl },
  ink: { tvl },
  plasma: { tvl },
  avax: { tvl },
  katana: { tvl },
  hyperliquid: { tvl },
  robinhood: { tvl },
  monad: { tvl },
  flare: { tvl }
};
