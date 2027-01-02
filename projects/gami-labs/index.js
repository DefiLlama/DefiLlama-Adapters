const { getCuratorTvl } = require('../helper/curators')
const { getConfig } = require('../helper/cache')
const { get } = require('../helper/http')

// Public registry of the vaults curated by Gami Labs. It only lists addresses, TVL is read on-chain.
const REGISTRY_API = 'https://nav-api.cd2a.fr/public-api/defillama/tvl'

// getCuratorTvl ignores keys it does not know, so list the ones supported on each chain
const EVM_KEYS = ['erc4626', 'silo', 'midasTokens']
const CHAIN_KEYS = {
  ethereum: EVM_KEYS,
  base: EVM_KEYS,
  flare: EVM_KEYS,
  hemi: EVM_KEYS,
  avax: EVM_KEYS,
  robinhood: EVM_KEYS,
  stellar: ['upshiftStellar'],
}

function isValidRegistry(registry) {
  if (registry?.version !== 1 || !registry.blockchains) return false
  const lists = Object.values(registry.blockchains).flatMap(vaults => Object.values(vaults ?? {}))
  return lists.length > 0 && lists.every(list => Array.isArray(list) && list.length > 0 && list.every(i => typeof i === 'string' && i))
}

async function getRegistry() {
  // validate inside the fetcher: a bad response must fall back to the cache, not overwrite it
  const registry = await getConfig('gami-labs/registry', undefined, {
    fetcher: async () => {
      const data = await get(REGISTRY_API)
      if (!isValidRegistry(data)) throw new Error('gami-labs: invalid vault registry')
      return data
    },
  })
  // getConfig returns {} when both the endpoint and the cache are unavailable
  if (!isValidRegistry(registry)) throw new Error('gami-labs: vault registry unavailable')

  for (const [chain, vaults] of Object.entries(registry.blockchains)) {
    if (!CHAIN_KEYS[chain]) throw new Error(`gami-labs: chain ${chain} is in the registry but not exported by this adapter`)
    const unknownKey = Object.keys(vaults).find(key => !CHAIN_KEYS[chain].includes(key))
    if (unknownKey) throw new Error(`gami-labs: unsupported vault type ${unknownKey} on ${chain}`)
  }
  return registry.blockchains
}

async function tvl(api) {
  const vaults = (await getRegistry())[api.chain]
  if (!vaults) return {} // no vault listed on this chain
  return getCuratorTvl(api, vaults)
}

module.exports = {
  timetravel: false,
  doublecounted: true,
  methodology: 'Count all assets deposited in all vaults curated by Gami Labs',
}

Object.keys(CHAIN_KEYS).forEach(chain => { module.exports[chain] = { tvl } })
