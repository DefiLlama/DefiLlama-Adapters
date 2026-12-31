const { getConfig } = require('../helper/cache')
const { PublicKey } = require('@solana/web3.js')
const { sumTokens2 } = require('../helper/unwrapLPs')
const { sumTokens2: sumSolanaTokens } = require('../helper/solana')
const ADDRESSES = require('../helper/coreAssets.json')

const REGISTRY_URL = 'https://raw.githubusercontent.com/hyperlane-xyz/hyperlane-registry/main/deployments/warp_routes/warpRouteConfigs.yaml'

const COLLATERAL_STANDARDS = new Set([
  'EvmHypCollateral',
  'EvmHypCollateralFiat',
  'EvmHypOwnerCollateral',
  'EvmHypRebaseCollateral',
  'EvmHypCrossCollateralRouter',
])

// xERC20 lockbox routes: collateralAddressOrDenom is the lockbox, which holds the underlying token
const LOCKBOX_STANDARDS = new Set(['EvmHypXERC20Lockbox', 'EvmHypVSXERC20Lockbox'])

// a lockbox backs every bridge on its xERC20, these are also live on CCIP and already counted by projects/ccip (getLockbox)
const LOCKBOXES_COUNTED_BY_CCIP = new Set([
  '0x6d265c7dd8d76f25155f1a7687c693fdc1220d12', // oUSDT, ethereum
  '0x0797c6f55f5c9005996a55959a341018cf69a963', // oXAUT, ethereum
])

const NATIVE_STANDARDS = new Set(['EvmHypNative'])

// Solana warp programs keep deposits in accounts derived from the program id (addressOrDenom)
const SOLANA_COLLATERAL_STANDARDS = new Set(['SealevelHypCollateral', 'SealevelHypCrossCollateral'])
const SOLANA_NATIVE_STANDARD = 'SealevelHypNative'

const CHAIN_MAP = {
  avalanche: 'avax',
  gnosis: 'xdai',
  hyperevm: 'hyperliquid',
  zoramainnet: 'zora',
  swell: 'swellchain',
}

function parseRegistry(yamlStr) {
  const registry = {}
  let currentRoute = null
  let currentToken = null

  for (const line of yamlStr.split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue
    const indent = line.search(/\S/)

    if (indent === 0 && line.endsWith(':')) {
      currentRoute = { tokens: [] }
      registry[line.slice(0, -1)] = currentRoute
      currentToken = null
    } else if (indent === 4 && line.trimStart().startsWith('- ')) {
      currentToken = {}
      if (currentRoute) currentRoute.tokens.push(currentToken)
      const m = line.match(/- (\w+):\s*(.+)/)
      if (m) currentToken[m[1]] = m[2].trim().replace(/^"|"$/g, '')
    } else if (indent === 6 && currentToken) {
      const m = line.match(/(\w+):\s*(\S.*)/)
      if (m) currentToken[m[1]] = m[2].trim().replace(/^"|"$/g, '')
    }
  }
  return registry
}

let _registry
async function fetchRegistry() {
  if (!_registry) {
    const data = await getConfig('hyperlane/warp-routes', REGISTRY_URL)
    _registry = parseRegistry(data)
  }
  return _registry
}

function getTokensAndOwners(registry, chain) {
  const tokensAndOwners = []
  const lockboxes = []
  for (const route of Object.values(registry)) {
    for (const token of route.tokens || []) {
      const registryChain = CHAIN_MAP[token.chainName] || token.chainName
      if (registryChain !== chain) continue

      if (COLLATERAL_STANDARDS.has(token.standard) && token.collateralAddressOrDenom) {
        tokensAndOwners.push([token.collateralAddressOrDenom, token.addressOrDenom])
      } else if (LOCKBOX_STANDARDS.has(token.standard) && token.collateralAddressOrDenom) {
        if (!LOCKBOXES_COUNTED_BY_CCIP.has(token.collateralAddressOrDenom.toLowerCase())) lockboxes.push(token.collateralAddressOrDenom)
      } else if (NATIVE_STANDARDS.has(token.standard)) {
        tokensAndOwners.push([ADDRESSES.null, token.addressOrDenom])
      }
    }
  }
  return { tokensAndOwners, lockboxes }
}

async function tvl(api) {
  const registry = await fetchRegistry()
  const { tokensAndOwners, lockboxes: allLockboxes } = getTokensAndOwners(registry, api.chain)
  const lockboxes = [...new Set(allLockboxes)]
  const lockboxTokens = await api.multiCall({ abi: 'address:ERC20', calls: lockboxes })
  lockboxTokens.forEach((token, i) => tokensAndOwners.push([token, lockboxes[i]]))
  return sumTokens2({ api, tokensAndOwners })
}

function getSolanaVault(program, name) {
  const seeds = ['hyperlane_token', '-', name].map(i => Buffer.from(i))
  return PublicKey.findProgramAddressSync(seeds, new PublicKey(program))[0].toString()
}

async function solanaTvl(api) {
  const registry = await fetchRegistry()
  const tokenAccounts = new Set()
  const solOwners = new Set()
  for (const { tokens } of Object.values(registry)) {
    for (const { chainName, standard, addressOrDenom } of tokens) {
      if (chainName !== 'solanamainnet') continue
      if (SOLANA_COLLATERAL_STANDARDS.has(standard)) tokenAccounts.add(getSolanaVault(addressOrDenom, 'escrow'))
      else if (standard === SOLANA_NATIVE_STANDARD) solOwners.add(getSolanaVault(addressOrDenom, 'native_collateral'))
    }
  }
  return sumSolanaTokens({ api, tokenAccounts: [...tokenAccounts], solOwners: [...solOwners] })
}

// All chains that have collateral/native warp routes in the registry
const chains = [
  'arbitrum', 'avax', 'base', 'blast', 'bsc', 'celo', 'ethereum',
  'xdai', 'hyperliquid', 'ink', 'linea', 'mantle', 'metis',
  'mode', 'optimism', 'polygon', 'scroll', 'sei', 'sonic',
  'swellchain', 'unichain', 'zora', 'plume', 'plasma',
  'vana', 'bsquared',
]

const deadChains = ['mint']

module.exports = {
  methodology: 'TVL counts the tokens locked in Hyperlane Warp Route collateral contracts and xERC20 lockboxes, fetched dynamically from the Hyperlane registry.',
}

chains.forEach(chain => {
  module.exports[chain] = { tvl }
})

module.exports.solana = { tvl: solanaTvl }

deadChains.forEach(chain => {
  module.exports[chain] = { tvl: () => ({}) }
})

