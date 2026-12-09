// iDos Games: a launchpad for game and app tokens.
// https://idosgames.com - contract map for indexers: https://idosgames.com/docs/en/token/token-api/#for-indexers
//
// The platform publishes every contract address in a versioned public registry. Every network stack of release
// v4core-2026.12 and later is listed from registry version 4 on, and a new version appears when a network gets a new
// stack, so the adapter reads version 4 and every version after it until the registry answers null:
//   EVM:    https://api.idosgames.com/api/StaticData/EvmChainConfigs/{version}  (keyed by chain id)
//   Solana: https://api.idosgames.com/api/StaticData/SolanaConfig/{version}
//
// TVL is the network coin and stablecoins held by the platform's contracts:
//   - RewardPool: game reward pools and player deposits; HolderStaking: staking rewards not yet claimed by holders;
//     FeeSplitter: trading fees taken by the Uniswap v4 hooks and not yet paid out; CurvePool (when deployed):
//     bonding-curve reserves;
//   - Solana: the platform_pool program (game pools and deposits) and the creator_hub program (creator and staker
//     income of every launch, waiting to be claimed);
//   - BNB Chain: the reserves of the first launchpad's bonding-curve pools.
// Launched game tokens are not counted. Pool liquidity is locked in Uniswap v4 / Meteora pools and is counted by those
// protocols.

const ADDRESSES = require('../helper/coreAssets.json')
const { get } = require('../helper/http')
const { sumTokens2 } = require('../helper/unwrapLPs')
const { sumTokens2: sumSolanaTokens, getConnection } = require('../helper/solana')
const { PublicKey } = require('@solana/web3.js')
const { createHash } = require('crypto')
const bs58 = require('bs58').default ?? require('bs58')

const REGISTRY = 'https://api.idosgames.com/api/StaticData'
const FIRST_VERSION = 4
const MAX_VERSIONS = 100 // loop guard for the registry walk

// registry chain id -> DefiLlama chain
const EVM_CHAINS = {
  8453: 'base',
  4663: 'robinhood',
  99901: 'elysium', // Elysium by Kinetiq
  56: 'bsc',
}

// The first launchpad on BNB Chain (bonding-curve pools, before the registry's v4 stacks).
const BSC_LEGACY_POOLS = [
  '0xbb0Bb14102001763c5bB5C54c5CB2ED922303936',
  '0x85Ee4B62B3d6564aBcC7eFC65fA2aD9dB3a875d3',
]

// The registry answers null for the first version that does not exist yet: that ends the walk. A failed request throws
// (helper/http get), so a network or server error fails the run instead of silently dropping versions.
const registryCache = {}
function registryVersions(kind) {
  if (!registryCache[kind]) {
    registryCache[kind] = (async () => {
      const versions = []
      for (let v = FIRST_VERSION; v < FIRST_VERSION + MAX_VERSIONS; v++) {
        const config = await get(`${REGISTRY}/${kind}/${v}`)
        if (config === null || config === '' || config === 'null') break
        if (typeof config !== 'object') throw new Error(`idos-games: unexpected registry answer for ${kind}/${v}`)
        versions.push(config)
      }
      if (!versions.length) throw new Error(`idos-games: registry ${kind} has no version ${FIRST_VERSION}`)
      return versions
    })().catch((e) => {
      delete registryCache[kind]
      throw e
    })
  }
  return registryCache[kind]
}

const isAddress = (a) => typeof a === 'string' && /^0x[0-9a-fA-F]{40}$/.test(a) && !/^0x0{40}$/.test(a)

async function evmTvl(api) {
  const chainId = Object.keys(EVM_CHAINS).find((id) => EVM_CHAINS[id] === api.chain)
  const owners = new Set()
  const tokens = new Set([ADDRESSES.null])
  for (const version of await registryVersions('EvmChainConfigs')) {
    const c = version[chainId]
    if (!c) continue
    for (const a of [c.platformPoolContractAddress, c.holderStakingContractAddress, c.feeSplitterContractAddress, c.curvePoolContractAddress])
      if (isAddress(a)) owners.add(a.toLowerCase())
    for (const t of [c.wrappedNativeTokenAddress, c.stableTokenAddress, ...(c.quoteTokens || []).map((q) => (typeof q === 'string' ? q : q?.address))])
      if (isAddress(t)) tokens.add(t.toLowerCase())
  }
  if (api.chain === 'bsc') BSC_LEGACY_POOLS.forEach((a) => owners.add(a.toLowerCase()))
  return sumTokens2({ api, owners: [...owners], tokens: [...tokens] })
}

// Anchor account discriminator: the first 8 bytes of sha256("account:<Name>")
const discriminator = (name) => createHash('sha256').update(`account:${name}`).digest().subarray(0, 8)

async function programAccounts(programId, name) {
  return getConnection().getProgramAccounts(new PublicKey(programId), {
    filters: [{ memcmp: { offset: 0, bytes: bs58.encode(discriminator(name)) } }],
  })
}

// the Solana helper reads balances at a past date (instead of live) when the run's timestamp is before today, UTC
const isHistoricalRun = (api) => Boolean(api.timestamp) && api.timestamp < Math.floor(Date.now() / 86400000) * 86400

async function solanaTvl(api) {
  const historical = isHistoricalRun(api)
  const owners = new Set()
  const solOwners = new Set()
  for (const c of await registryVersions('SolanaConfig')) {
    if (c.platformPoolContractAddress) {
      const pool = new PublicKey(c.platformPoolContractAddress)
      owners.add(PublicKey.findProgramAddressSync([Buffer.from('vault')], pool)[0].toBase58()) // token vault
      solOwners.add(PublicKey.findProgramAddressSync([Buffer.from('sol_vault')], pool)[0].toBase58()) // SOL vault
    }
    if (c.creatorHubProgramAddress) {
      // every launch (Meteora DBC and pump.fun) keeps its creator and staker income in token accounts of its PDA
      for (const { pubkey } of await programAccounts(c.creatorHubProgramAddress, 'Launch')) owners.add(pubkey.toBase58())
      // a pump.fun launch also gets its bonding-curve creator fee as native lamports on the PumpLaunch PDA itself
      // (WSOL from the AMM sits on its token account, read below). A live run counts the lamports above the
      // rent-exempt minimum here; a historical run takes no live balance: the helper's historical path already reads
      // the native SOL of every owner at that date.
      const rent = {}
      for (const { pubkey, account } of await programAccounts(c.creatorHubProgramAddress, 'PumpLaunch')) {
        owners.add(pubkey.toBase58())
        if (historical) continue
        const size = account.data.length
        rent[size] ??= await getConnection().getMinimumBalanceForRentExemption(size)
        if (account.lamports > rent[size]) api.add(ADDRESSES.solana.SOL, account.lamports - rent[size])
      }
    }
  }
  return sumSolanaTokens({
    api,
    owners: [...owners],
    solOwners: [...solOwners],
    tokens: [ADDRESSES.solana.SOL, ADDRESSES.solana.USDC, ADDRESSES.solana.USDT],
    computeTokenAccount: true,
    allowError: true,
  })
}

module.exports = {
  start: '2025-02-17', // first BNB Chain pool
  methodology:
    'Network coins and stablecoins held by the platform contracts listed in its public registry (version 4 and later): game reward pools and player deposits (RewardPool on EVM, platform_pool on Solana), trading fees not yet paid out (FeeSplitter), staking rewards not yet claimed (HolderStaking), creator and staker income of Solana launches (creator_hub), and the reserves of the first bonding-curve pools on BNB Chain. Launched game tokens are not counted; DEX pool liquidity is counted by Uniswap v4 and Meteora.',
  solana: { tvl: solanaTvl },
}

Object.values(EVM_CHAINS).forEach((chain) => {
  module.exports[chain] = { tvl: evmTvl }
})
