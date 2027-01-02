const { getLogs2 } = require("../../helper/cache/getLogs")
const { ABI, MorphoConfigs, EulerConfigs, SiloConfigs, VesuConfigs } = require('./configs')
const { leaveOutMorphoBadDebt } = require('./morpho-bad-debt')
const { nullAddress } = require('../tokenMapping')
const { multiCall } = require('../chain/starknet')
const { bs58 } = require('@project-serum/anchor/dist/cjs/utils/bytes')
const { getProvider, getConnection, getMultipleAccounts } = require('../solana')
const kvaultIdl = require('../../gauntlet/kvault-idl.json')
const { Program, BN } = require("@project-serum/anchor")
const { PublicKey } = require("@solana/web3.js")
const { callSoroban } = require('../chain/stellar')
const sui = require('../chain/sui')
const { exponentStrategyVaultTvl } = require('./exponent')


async function kaminoLendVaultTvl(api, { adminAddress, vaults, blacklistedVaults = [] }) {
  const KAMINO_LEND_VAULT_LAYER_PROGRAM_ID = new PublicKey('KvauGMspG5k6rtzrqqn7WNn3oZdyKqLKwK2XWQ8FLjd')


  const connection = getConnection()
  const provider = getProvider()

  // Load the kvault IDL
  const kvaultProgram = new Program(kvaultIdl, KAMINO_LEND_VAULT_LAYER_PROGRAM_ID, provider)
  blacklistedVaults = blacklistedVaults ? blacklistedVaults.map(addr => addr.toString()) : []
  blacklistedVaults = new Set(blacklistedVaults)

  let rawAccounts = []
  if (adminAddress) {

    if (typeof adminAddress === 'string')
      adminAddress = new PublicKey(adminAddress)
    // Query vault accounts directly using getProgramAccounts with base58 encoded filter
    const adminBytes = adminAddress.toBuffer()
    rawAccounts = await connection.getProgramAccounts(
      KAMINO_LEND_VAULT_LAYER_PROGRAM_ID,
      {
        filters: [
          {
            memcmp: {
              offset: 8, // After 8-byte Anchor discriminator
              bytes: bs58.encode(adminBytes)
            }
          }
        ]
      }
    )
    rawAccounts = rawAccounts.filter(({ pubkey }) => !blacklistedVaults.has(pubkey.toString()))
  } else if (vaults) {
    // If specific vaults are provided, fetch those accounts directly
    const vaultPubkeys = vaults.map(v => new PublicKey(v))
    const accountInfos = await connection.getMultipleAccountsInfo(vaultPubkeys)
    const missingVaults = vaultPubkeys.filter((_, idx) => !accountInfos[idx]?.data)
    if (missingVaults.length)
      throw new Error(`kaminoLendVaultTvl: missing vault accounts: ${missingVaults.map(v => v.toString()).join(', ')}`)
    rawAccounts = vaultPubkeys.map((pubkey, idx) => ({ account: { pubkey, data: accountInfos[idx].data } }))
  }

  // Extract vault data and calculate total AUM from prevAumSf
  for (const { account } of rawAccounts) {
    // Decode the account using Anchor's coder
    const vaultState = kvaultProgram.coder.accounts.decode('VaultState', account.data)
    const tokenMint = vaultState.tokenMint.toString()

    // prevAumSf is in scaled fixed point format (60-bit fractional part)
    // It represents the AUM in token's native units (already includes decimals)
    // Total AUM = prevAumSf / (2^60)
    const prevAumSf = vaultState.prevAumSf
    const SCALING_FACTOR = BigInt(2) ** BigInt(60) // 2^60 for 60-bit fractional part

    // Convert prevAumSf to BigInt (it's a u128, which Anchor returns as BN or string)
    const aumSfBigInt = typeof prevAumSf === 'string' ? BigInt(prevAumSf) : BigInt(prevAumSf.toString())

    // Calculate total tokens: prevAumSf / 2^60
    // prevAumSf is already in token's smallest unit (with decimals), so we just divide by the scaling factor
    const totalTokens = aumSfBigInt / SCALING_FACTOR

    api.add(tokenMint, totalTokens.toString())
  }
}

function isOwner(owner, owners) {
  for (const item of owners) {
    if (String(item).toLowerCase() === String(owner).toLowerCase()) {
      return true
    }
  }
  return false
}

async function getMorphoVaults(api, owners, {
  getAllVaults = false, // needed for morpho tvl computation
  onlyUseExistingCache = false, 
} = {}) {
  let allVaults = []
  const safeBlock = (await api.getBlock()) - 200

  // Query v1 vaults
  if (MorphoConfigs[api.chain]?.vaultFactories) {
    let filter = getAllVaults ? _ => true : log => isOwner(log.initialOwner, owners)
    for (const factory of MorphoConfigs[api.chain].vaultFactories) {
      const vaultOfOwners = (
        await getLogs2({
          api,
          eventAbi: ABI.morpho.CreateMetaMorphoEvent,
          target: factory.address,
          fromBlock: factory.fromBlock,
          toBlock: safeBlock,
          onlyUseExistingCache,
        })
      ).filter(filter).map((log) => log.metaMorpho)
      allVaults = allVaults.concat(vaultOfOwners)
    }
  }

  // Query v2 vaults
  if (MorphoConfigs[api.chain]?.vaultFactoriesV2) {
    let filter = getAllVaults ? _ => true : log => isOwner(log.owner, owners)
    for (const factory of MorphoConfigs[api.chain].vaultFactoriesV2) {
      const vaultOfOwners = (
        await getLogs2({
          api,
          eventAbi: ABI.morpho.CreateVaultV2Event,
          target: factory.address,
          fromBlock: factory.fromBlock,
          toBlock: safeBlock
        })
      ).filter(filter).map((log) => log.newVaultV2)
      allVaults = allVaults.concat(vaultOfOwners)
    }
  }

  return allVaults
}

async function getEulerVaults(api, owners) {
  let allVaults = []
  for (const factory of EulerConfigs[api.chain].vaultFactories) {
    const getProxyListLength = await api.call({
      abi: ABI.euler.getProxyListLength,
      target: factory,
    });
    if (getProxyListLength) {
      const lists = []
      for (let i = 0; i < Number(getProxyListLength); i++) {
        lists.push(i);
      }
      const proxyAddresses = await api.multiCall({
        abi: ABI.euler.proxyList,
        calls: lists.map(index => {
          return {
            target: factory,
            params: [index],
          }
        }),
      })
      const proxyCreators = await api.multiCall({
        abi: ABI.euler.creator,
        calls: proxyAddresses,
      });
      for (let i = 0; i < proxyAddresses.length; i++) {
        if (isOwner(proxyCreators[i], owners)) {
          allVaults.push(proxyAddresses[i])
        }
      }
    }
  }
  return allVaults
}

async function getSiloVaults(api, owners) {
  let allVaults = []
  for (const factory of SiloConfigs[api.chain].vaultFactories) {
    const siloVaults = (
      await getLogs2({
        api,
        eventAbi: ABI.silo.CreateSiloVaultEvent,
        target: factory.address,
        fromBlock: factory.fromBlock,
      })
    ).map((log) => log.vault)
    const siloVaultsOwners = await api.multiCall({
      abi: ABI.owner,
      calls: siloVaults,
    })
    for (let i = 0; i < siloVaultsOwners.length; i++) {
      if (isOwner(siloVaultsOwners[i], owners)) {
        if (SiloConfigs[api.chain]?.blacklistedVaults?.includes(siloVaults[i].toLowerCase())) continue // skip blacklisted vaults
        allVaults.push(siloVaults[i])
      }
    }
  }
  return allVaults
}

// An Euler (EVK) vault that is fully lent while its borrow rate has been cut to near zero has stopped
// charging its borrowers, which a lender only does once the loans are not coming back. Its loans are
// left out and the vault counts only its cash.
const FROZEN_MIN_UTILIZATION_BPS = 9500n // 95% lent out
const FROZEN_MAX_BORROW_APR_BPS = 100n // 1% a year, far below any market rate for a fully lent vault
const SECONDS_PER_YEAR = 31536000n
const RAY = 10n ** 27n // EVK interestRate() is a per-second rate scaled by 1e27

function isFrozenEulerVault(cash, totalBorrows, interestRate) {
  if (cash == null || totalBorrows == null || interestRate == null) return false
  const total = BigInt(cash) + BigInt(totalBorrows)
  if (total === 0n) return false
  const utilizationBps = BigInt(totalBorrows) * 10000n / total
  const borrowAprBps = BigInt(interestRate) * SECONDS_PER_YEAR * 10000n / RAY
  return utilizationBps >= FROZEN_MIN_UTILIZATION_BPS && borrowAprBps < FROZEN_MAX_BORROW_APR_BPS
}

async function countFrozenEulerVaultsAtCash(api, vaults, totalAssets) {
  const [cash, totalBorrows, interestRates] = await Promise.all([ABI.euler.cash, ABI.euler.totalBorrows, ABI.euler.interestRate]
    .map(abi => api.multiCall({ abi, calls: vaults, permitFailure: true })))
  vaults.forEach((_, i) => {
    if (totalAssets[i] && isFrozenEulerVault(cash[i], totalBorrows[i], interestRates[i])) totalAssets[i] = cash[i]
  })
}

// euler: run the frozen-Euler check (Euler vault lists only). booked: collects the vaults whose
// asset() and totalAssets() reads succeeded, for the cross-holding netting.
async function getCuratorTvlErc4626(api, vaults, { euler = false, booked = new Set() } = {}) {
  if (!vaults || vaults.length === 0) return;
  vaults = vaults.map(v => v.toLowerCase())
  vaults = [...new Set(vaults)] // de-dup vault addresses

  // Get assets and totalAssets for all vaults
  const assets = await api.multiCall({ abi: ABI.ERC4626.asset, calls: vaults, permitFailure: true })
  const totalAssets = await api.multiCall({ abi: ABI.ERC4626.totalAssets, calls: vaults, permitFailure: true })
  vaults.forEach((vault, i) => { if (assets[i] && totalAssets[i]) booked.add(vault) })
  if (euler) await countFrozenEulerVaultsAtCash(api, vaults, totalAssets)

  // Check which vaults are Morpho v2 (have liquidityAdapter function)
  const liquidityAdapters = await api.multiCall({
    abi: ABI.morphoV2.liquidityAdapter,
    calls: vaults,
    permitFailure: true,
  })

  // Morpho vaults holding bad debt count only what they can pay back (see ./morpho-bad-debt.js)
  await leaveOutMorphoBadDebt(api, vaults, assets, totalAssets)

  // Separate vaults into Morpho v2 and others
  const v2Vaults = []
  const otherVaults = []
  const vaultMap = new Map() // vault address -> vaultInfo

  for (let i = 0; i < vaults.length; i++) {
    if (!assets[i] || !totalAssets[i]) continue

    const vaultInfo = {
      vault: vaults[i],
      asset: assets[i],
      totalAssets: BigInt(totalAssets[i] || 0),
      liquidityAdapter: liquidityAdapters[i],
    }

    vaultMap.set(vaults[i].toLowerCase(), vaultInfo)

    if (liquidityAdapters[i]) {
      v2Vaults.push(vaultInfo)
    } else {
      otherVaults.push(vaultInfo)
    }
  }

  if (v2Vaults.length === 0) {
    // No v2 vaults, process all normally
    for (const vaultInfo of otherVaults) {
      api.add(vaultInfo.asset, vaultInfo.totalAssets)
    }
    return
  }

  // For each v2 vault, get the v1 vault address via the adapter
  // Try liquidityAdapter first, fall back to adapters(0)
  const isValid = (addr) => addr && addr !== nullAddress

  const v1ViaLA = await api.multiCall({
    abi: ABI.morphoAdapter.morphoVaultV1,
    calls: v2Vaults.map(v => v.liquidityAdapter),
    permitFailure: true,
  })

  // For vaults where LA didn't resolve to a V1, try adapters(0) as fallback
  const fallbackVaults = v2Vaults.filter((_, i) => !isValid(v1ViaLA[i]))
  const fallbackResults = new Map() // vault address -> { v1, depositor }

  if (fallbackVaults.length > 0) {
    const adapters0 = await api.multiCall({
      abi: ABI.morphoV2.adapters,
      calls: fallbackVaults.map(v => ({ target: v.vault, params: [0] })),
      permitFailure: true,
    })
    const v1ViaA0 = await api.multiCall({
      abi: ABI.morphoAdapter.morphoVaultV1,
      calls: adapters0.map(a => isValid(a) ? a : nullAddress),
      permitFailure: true,
    })
    for (let i = 0; i < fallbackVaults.length; i++) {
      if (isValid(v1ViaA0[i])) {
        fallbackResults.set(fallbackVaults[i].vault, { v1: v1ViaA0[i], depositor: adapters0[i] })
      }
    }
  }

  // Build v1 vault addresses and the depositor (adapter that holds v1 shares)
  const v1VaultAddresses = []
  const v1Depositors = []
  for (let i = 0; i < v2Vaults.length; i++) {
    const fallback = fallbackResults.get(v2Vaults[i].vault)
    if (isValid(v1ViaLA[i])) {
      // v1 from liquidityAdapter()
      v1VaultAddresses.push(v1ViaLA[i])
      v1Depositors.push(v2Vaults[i].liquidityAdapter)
    } else if (fallback) {
      // v1 from adapters(0)
      v1VaultAddresses.push(fallback.v1)
      v1Depositors.push(fallback.depositor)
    } else {
      // no v1 found
      v1VaultAddresses.push(null)
      v1Depositors.push(null)
    }
  }

  // Track which v1 vaults are found via v2 adapters (to avoid double-counting)
  const v1VaultsFromV2 = new Set()
  for (let i = 0; i < v1VaultAddresses.length; i++) {
    const v1Address = v1VaultAddresses[i]
    if (!v1Address) continue
    const v1InList = vaultMap.get(v1Address.toLowerCase())
    if (!v1InList) continue
    // make sure the same asset here
    if (v1InList.asset.toLowerCase() !== v2Vaults[i].asset.toLowerCase()) continue
    v1VaultsFromV2.add(v1Address.toLowerCase())
  }

  // Process non-Morpho vaults, but skip v1 vaults that will be handled via v2 de-duplication
  for (const vaultInfo of otherVaults) {
    if (!v1VaultsFromV2.has(vaultInfo.vault.toLowerCase())) {
      api.add(vaultInfo.asset, vaultInfo.totalAssets)
    }
  }

  // Build morpho pairs: v2 vault -> v1 vault data
  const morphoPairs = []

  for (let i = 0; i < v2Vaults.length; i++) {
    const v2 = v2Vaults[i]
    const v1Address = v1VaultAddresses[i]

    if (!v1Address) {
      // If we can't get v1 address, just process v2 normally
      api.add(v2.asset, v2.totalAssets)
      continue
    }

    const v1InList = vaultMap.get(v1Address.toLowerCase())
    const assetsMatch = v1InList && v1InList.asset.toLowerCase() === v2.asset.toLowerCase()
    if (assetsMatch) {
      // v1 is in the curator's vault list and shares v2's asset — safe to dedup
      const v1 = {
        vault: v1Address,
        asset: v1InList.asset,
        totalAssets: v1InList.totalAssets,
      }
      morphoPairs.push({ v1, v2, depositor: v1Depositors[i] })
    } else {
      // Either v1 isn't curated by us, or the resolved "v1" isn't a real Morpho V1 of this v2
      // (asset mismatch). Either way, count v2 standalone.
      api.add(v2.asset, v2.totalAssets)
    }
  }

  // Group morpho pairs by their V1 vault to avoid counting V1 totalAssets multiple times
  const v1Groups = new Map() // v1 address -> { v1, v2Vaults: [] }
  for (const { v1, v2, depositor } of morphoPairs) {
    const key = v1.vault.toLowerCase()
    if (!v1Groups.has(key)) {
      v1Groups.set(key, { v1, v2Vaults: [] })
    }
    v1Groups.get(key).v2Vaults.push({ ...v2, depositor })
  }

  const v2VaultSet = new Set(v2Vaults.map(v => v.vault))

  // v2's deposits in v1: the v1 shares held by the v2 adapter, converted to underlying assets
  // (two multicalls for all pairs instead of two calls per pair)
  const deposits = [...v1Groups.values()].flatMap(({ v1, v2Vaults: v2List }) =>
    v2List.filter(v2 => v2.depositor).map(v2 => ({ v1, v2 })))
  const depositShares = await api.multiCall({
    abi: ABI.ERC4626.balanceOf,
    calls: deposits.map(({ v1, v2 }) => ({ target: v1.vault, params: [v2.depositor] })),
    permitFailure: true,
  })
  const heldDeposits = deposits.map((d, i) => ({ ...d, shares: depositShares[i] })).filter(d => d.shares && BigInt(d.shares) > 0n)
  const depositAssets = await api.multiCall({
    abi: ABI.ERC4626.convertToAssets,
    calls: heldDeposits.map(({ v1, shares }) => ({ target: v1.vault, params: [shares] })),
    permitFailure: true,
  })
  const v2DepositsInV1 = new Map() // v1 address -> assets its v2 vaults hold in it
  heldDeposits.forEach(({ v1 }, i) => {
    if (!depositAssets[i]) return
    const key = v1.vault.toLowerCase()
    v2DepositsInV1.set(key, (v2DepositsInV1.get(key) || 0n) + BigInt(depositAssets[i]))
  })

  // Process each unique V1 vault once, summing all V2 contributions
  for (const { v1, v2Vaults: v2List } of v1Groups.values()) {
    const totalV2Assets = v2List.reduce((sum, v2) => sum + v2.totalAssets, 0n)
    const totalV2DepositsInV1 = v2DepositsInV1.get(v1.vault.toLowerCase()) || 0n

    // Unique TVL = V1 + sum(V2) - sum(v2_deposits_in_v1)
    // Count V1 totalAssets only ONCE regardless of how many V2 vaults wrap it
    // a "V1" that is itself a curated V2 vault already books its totalAssets in its own v2 iteration
    const v1IsV2 = v2VaultSet.has(v1.vault.toLowerCase())
    let uniqueTvl = (v1IsV2 ? 0n : v1.totalAssets) + totalV2Assets - totalV2DepositsInV1
    if (uniqueTvl < 0n) uniqueTvl = 0n
    api.add(v1.asset, uniqueTvl)
  }
}

async function getCuratorTvlAccountableVault(api, vaults) {
  if (!vaults || vaults.length === 0) return

  const assets = await api.multiCall({ abi: ABI.ERC4626.asset, calls: vaults, permitFailure: true })
  const supplies = await api.multiCall({ abi: ABI.totalSupply, calls: vaults, permitFailure: true })
  const balances = await api.multiCall({ abi: ABI.ERC4626.convertToAssets, calls: vaults.map((vault, i) => ({ target: vault, params: [supplies[i] || 0] })), permitFailure: true })
  for (let i = 0; i < vaults.length; i++) {
    if (!assets[i] || !balances[i]) continue
    api.add(assets[i], balances[i])
  }
}

async function getCuratorTvlMidasToken(api, vaults) {
  // for plain access-controlled ERC20 share tokens minted 1:1 on deposit and burned on redeem
  // (e.g. Midas-style tokenized funds like EtherFi's "Liquid Euro"/weEUR).
  // There's no asset()/rate function - the token's own totalSupply() is the fund's AUM, and its
  // own market price (already tracked by the coins API) converts it to USD.
  if (!vaults || vaults.length === 0) return
  const totalSupplies = await api.multiCall({ abi: ABI.totalSupply, calls: vaults, permitFailure: true })
  for (let i = 0; i < vaults.length; i++) {
    if (!totalSupplies[i]) continue
    api.add(vaults[i], totalSupplies[i])
  }
}

async function getCuratorTvlAeraVault(api, vaults) {
  const assetRegistries = await api.multiCall({ abi: ABI.aera.assetRegistry, calls: vaults, permitFailure: true })
  const existedVaults = []
  const existedRegistries = []
  for (let i = 0; i < vaults.length; i++) {
    if (assetRegistries[i]) {
      existedVaults.push(vaults[i])
      existedRegistries.push(assetRegistries[i])
    }
  }
  const assets = await api.multiCall({ abi: ABI.aera.numeraireToken, calls: existedRegistries })
  const values = await api.multiCall({ abi: ABI.aera.value, calls: existedVaults, permitFailure: true })
  api.add(assets, values.map(v => v || 0))
}

async function getCuratorTvlVesuVault(api, vaults) {
  const poolAssets = vaults.map((pool_id) => VesuConfigs.assets.map((asset) => ({ pool_id, asset }))).flat();
  const calls = poolAssets.map(({ pool_id, asset }) => ({ target: VesuConfigs.singleton, params: [pool_id, asset] }))
  const assetStates = await multiCall({ calls, abi: VesuConfigs.abi.asset_config_unsafe, allAbi: VesuConfigs.allAbi });
  assetStates.forEach((res, index) => {
    const { reserve } = res['0']
    api.add(poolAssets[index].asset, reserve);
  });
}

async function getCuratorTvlVesuVaultV2(api, vaults) {
  const poolAssets = vaults.map((pool_id) => VesuConfigs.assetsV2.map((asset) => ({ pool_id, asset }))).flat();
  const calls = poolAssets.map(({ pool_id, asset }) => ({ target: VesuConfigs.poolFactory, params: [pool_id, asset] }));
  // felts come back as decimal strings, so go through BigInt before hex-encoding (String#toString(16) is a no-op)
  const toHex = (v) => `0x${BigInt(v).toString(16)}`
  const vTokensBigInts = await multiCall({ calls, abi: VesuConfigs.abiV2.v_token_for_asset, allAbi: VesuConfigs.allAbiV2 });
  const vTokens = vTokensBigInts.filter(v => BigInt(v) > 0n).map(toHex);
  const assetsBigInts = await multiCall({ calls: vTokens, abi: VesuConfigs.abiV2.asset, allAbi: VesuConfigs.allAbiV2 });
  const assets = assetsBigInts.map(toHex);
  const balances = await multiCall({ calls: vTokens, abi: VesuConfigs.abiV2.total_assets, allAbi: VesuConfigs.allAbiV2 });
  assets.forEach((asset, index) => {
    api.add(asset, balances[index] ? balances[index] : 0);
  });
}

async function getCuratorTvlBoringVault(api, vaults) {
  let filterHookVaults = []
  const hooks = await api.multiCall({ abi: ABI.boringVault.hook, calls: vaults, permitFailure: true })
  for (let i = 0; i < vaults.length; i++) {
    if (hooks[i]) {
      filterHookVaults.push({
        vault: vaults[i],
        hook: hooks[i],
      })
    }
  }

  let filterAccountantVaults = []
  const accountants = await api.multiCall({ abi: ABI.boringVault.accountant, calls: filterHookVaults.map(filterVault => filterVault.hook), permitFailure: true })
  for (let i = 0; i < filterHookVaults.length; i++) {
    if (accountants[i]) {
      filterAccountantVaults.push({
        vault: filterHookVaults[i].vault,
        hook: filterHookVaults[i].hook,
        accountant: accountants[i],
      })
    }
  }
  const assets = await api.multiCall({ abi: ABI.boringVault.base, calls: filterAccountantVaults.map(filterVault => filterVault.accountant) })
  const rates = await api.multiCall({ abi: ABI.boringVault.getRate, calls: filterAccountantVaults.map(filterVault => filterVault.accountant) })
  const supplies = await api.multiCall({ abi: ABI.totalSupply, calls: filterAccountantVaults.map(filterVault => filterVault.vault) })
  const decimals = await api.multiCall({ abi: ABI.decimals, calls: filterAccountantVaults.map(filterVault => filterVault.accountant) })
  for (let i = 0; i < assets.length; i++) {
    if (assets[i]) {
      api.add(assets[i], rates[i] * supplies[i] / 10 ** (Number(decimals[i])))
    }
  }
}

async function getCuratorTvlUpshiftV2(api, vaults) {
  // Upshift multiAssetVault: non-ERC4626, exposes asset() + getTotalAssets()
  await api.erc4626Sum({
    calls: vaults,
    tokenAbi: ABI.ERC4626.asset,
    balanceAbi: 'uint256:getTotalAssets',
    permitFailure: true,
  })
}

async function getCuratorTvlSymbioticVault(api, vaults) {
  const assets = await api.multiCall({ abi: ABI.symbiotic.collateral, calls: vaults, permitFailure: true })
  const existedVaults = []
  for (let i = 0; i < vaults.length; i++) {
    if (assets[i]) {
      existedVaults.push({
        vault: vaults[i],
        asset: assets[i],
      })
    }
  }
  const totalStakes = await api.multiCall({ abi: ABI.symbiotic.totalStake, calls: existedVaults.map(vault => vault.vault), permitFailure: true })
  api.add(assets, totalStakes.map(v => v || 0))
}

// Aave V4 hubs: getAddedAssets() is what the spokes supplied (liquidity + swept + owed, net of fees),
// but it keeps bad debt in as deficit until it is covered, so the deficit is taken out
async function getCuratorTvlAaveV4Hub(api, hubs) {
  const RAY = 10n ** 27n
  const assetCounts = await api.multiCall({ abi: ABI.aaveV4Hub.getAssetCount, calls: hubs })
  const calls = hubs.flatMap((hub, i) => Array.from({ length: Number(assetCounts[i]) }, (_, assetId) => ({ target: hub, params: [assetId] })))
  const assets = await api.multiCall({ abi: ABI.aaveV4Hub.getAssetUnderlyingAndDecimals, calls })
  const added = await api.multiCall({ abi: ABI.aaveV4Hub.getAddedAssets, calls })
  const deficits = await api.multiCall({ abi: ABI.aaveV4Hub.getAssetDeficitRay, calls })
  assets.forEach(([underlying], i) => {
    const amount = BigInt(added[i]) - BigInt(deficits[i]) / RAY
    if (amount > 0n) api.add(underlying, amount)
  })
}

async function getNested4626Vaults(api, vaults) {
  const vaultAsset = await api.multiCall({ abi: ABI.ERC4626.asset, calls: vaults, permitFailure: true })
  const nestedVaultAsset = await api.multiCall({ abi: ABI.ERC4626.asset, calls: vaultAsset, permitFailure: true })
  const totalAssets = await api.multiCall({ abi: ABI.ERC4626.totalAssets, calls: vaults, permitFailure: true })
  const convertedAssets = await api.multiCall({
    abi: ABI.ERC4626.convertToAssets,
    calls: vaultAsset.map((target, i) => ({ target, params: [totalAssets[i]] })),
    permitFailure: true,
  })
  for (let i = 0; i < vaults.length; i++) {
    const asset = nestedVaultAsset[i] || vaultAsset[i]
    const amount = nestedVaultAsset[i] ? convertedAssets[i] : totalAssets[i]
    if (asset && amount) api.add(asset, amount)
  }
}

// Shares of a counted vault that another counted vault of the same curator holds are in both vaults'
// assets: e.g. an Euler Earn vault allocating to the curator's eVaults, an IPOR, Aera or Lagoon vault
// holding the curator's Morpho vault, or an eVault whose asset is another counted vault. Each holding
// is counted once:
// - a holder whose asset is the issuer (an escrow vault) books the shares themselves, so they are
//   taken out of the holder's booking, in issuer shares;
// - MetaMorpho, Morpho V2 and EVK vaults count nothing but their own asset, so their other holdings
//   are left alone (Morpho V2 holdings through adapters are netted in getCuratorTvlErc4626);
// - any other holder (Euler Earn, IPOR, Aera, Veda, or the Safe that holds a Lagoon vault's assets)
//   counts the shares at their underlying value, which is taken out of the issuer's booking.
async function netCrossHoldings(api, issuers, holders) {
  issuers = [...new Set(issuers.map(v => v.toLowerCase()))]
  holders = [...new Set(holders.map(v => v.toLowerCase()))]
  const issuerSet = new Set(issuers)
  const [holderAssets, morphos, adapterCounts, cash, safes] = await Promise.all(
    [ABI.ERC4626.asset, 'address:MORPHO', 'uint256:adaptersLength', 'uint256:cash', 'address:safe']
      .map(abi => api.multiCall({ abi, calls: holders, permitFailure: true })))

  const pairs = []
  holders.forEach((holder, i) => {
    const asset = holderAssets[i]?.toLowerCase()
    if (issuerSet.has(asset)) pairs.push({ issuer: asset, holder, ownAsset: holderAssets[i] })
    else if (!morphos[i] && adapterCounts[i] == null && cash[i] == null)
      issuers.filter(issuer => issuer !== holder).forEach(issuer => pairs.push({ issuer, holder }))
    if (safes[i] && safes[i] !== nullAddress)
      issuers.filter(issuer => issuer !== holder).forEach(issuer => pairs.push({ issuer, holder: safes[i] }))
  })
  if (!pairs.length) return

  const shares = await api.multiCall({ abi: ABI.ERC4626.balanceOf, calls: pairs.map(({ issuer, holder }) => ({ target: issuer, params: [holder] })), permitFailure: true })
  const held = pairs.map((pair, i) => ({ ...pair, shares: shares[i] })).filter(({ shares }) => shares && BigInt(shares) > 0n)
  held.filter(h => h.ownAsset).forEach(h => api.add(h.ownAsset, -BigInt(h.shares)))
  const valued = held.filter(h => !h.ownAsset)
  if (!valued.length) return
  const assets = await api.multiCall({ abi: ABI.ERC4626.asset, calls: valued.map(h => h.issuer), permitFailure: true })
  const amounts = await api.multiCall({ abi: ABI.ERC4626.convertToAssets, calls: valued.map(h => ({ target: h.issuer, params: [h.shares] })), permitFailure: true })
  valued.forEach((_, i) => {
    if (assets[i] && amounts[i]) api.add(assets[i], -BigInt(amounts[i]))
  })
}

// Upshift Solana Anchor VaultState layout (same as projects/upshift/index.js):
// 8-byte discriminator, 5 pubkeys (deposit mint is pubkey #3), u32 withdrawal_fee,
// then u64 local_aum and u64 deployed_aum.
const UPSHIFT_SOLANA_PROGRAM = 'up12bytoZBmwofqsySf2uqKQ7zpfeKiAWwfvqzJjtRt'
const UPSHIFT_VAULT_STATE_DISCRIMINATOR = Buffer.from([228, 196, 82, 165, 98, 210, 235, 152])
const UPSHIFT_DEPOSIT_MINT_OFFSET = 8 + 32 * 3
const UPSHIFT_LOCAL_AUM_OFFSET = 8 + 32 * 5 + 4
const UPSHIFT_DEPLOYED_AUM_OFFSET = UPSHIFT_LOCAL_AUM_OFFSET + 8
const UPSHIFT_MIN_VAULT_STATE_LEN = UPSHIFT_DEPLOYED_AUM_OFFSET + 8

async function upshiftSolanaVaultTvl(api, vaults) {
  const accounts = await getMultipleAccounts(vaults)
  for (const account of accounts) {
    if (!account?.data) continue
    const data = account.data
    if (!UPSHIFT_VAULT_STATE_DISCRIMINATOR.equals(data.subarray(0, 8))) continue
    if (account.owner?.toString() !== UPSHIFT_SOLANA_PROGRAM) continue
    if (data.length < UPSHIFT_MIN_VAULT_STATE_LEN) continue

    const mint = new PublicKey(data.subarray(UPSHIFT_DEPOSIT_MINT_OFFSET, UPSHIFT_DEPOSIT_MINT_OFFSET + 32)).toString()
    const total = data.readBigUInt64LE(UPSHIFT_LOCAL_AUM_OFFSET) + data.readBigUInt64LE(UPSHIFT_DEPLOYED_AUM_OFFSET)
    if (total > 0n) api.add(mint, total.toString())
  }
}

async function getCuratorTvl(api, vaults) {

  if (api.chain === 'solana') {
    const adminAddress = vaults.kaminoLendVaultAdmins ?? []
    const kaminoLendVaults = vaults.kaminoLendVaults ?? []
    for (const admin of adminAddress)
      await kaminoLendVaultTvl(api, { adminAddress: admin, blacklistedVaults: kaminoLendVaults })

    if (kaminoLendVaults.length > 0)
      await kaminoLendVaultTvl(api, { vaults: kaminoLendVaults })

    const upshiftSolana = vaults.upshiftSolana ?? []
    if (upshiftSolana.length > 0)
      await upshiftSolanaVaultTvl(api, upshiftSolana)

    // Exponent strategy vaults, matched on their roles.curator key
    const exponentVaultCurators = vaults.exponentVaultCurators ?? []
    if (exponentVaultCurators.length > 0)
      await exponentStrategyVaultTvl(api, exponentVaultCurators)

    return api.getBalances()
  }

  if (api.chain === 'stellar') {
    // upshift.io Soroban vaults (OZ FungibleVault): total_assets() returns the
    // underlying held, query_asset() returns the asset's Soroban contract address.
    const upshiftVaults = vaults.upshiftStellar ?? []
    for (const vault of upshiftVaults) {
      const asset = await callSoroban(vault, 'query_asset')
      const totalAssets = await callSoroban(vault, 'total_assets')
      api.add(asset, totalAssets.toString())
    }

    return api.getBalances()
  }

  if (api.chain === 'sui') {
    // NAVI vaults (navi_vault::Vault<CoinType>), every vault of each package found on-chain by type.
    // total_assets is the idle balance plus what the vault supplied to NAVI lending markets.
    for (const pkg of vaults.naviVaultPackages ?? []) {
      const naviVaults = await sui.getObjectsByType(`${pkg}::navi_vault::Vault`)
      naviVaults.forEach(vault => api.add(vault.type.split('<')[1].slice(0, -1), vault.fields.total_assets))
    }

    return api.getBalances()
  }

  const allVaults = {
    morpho: vaults.morpho ? vaults.morpho : [],
    euler: vaults.euler ? vaults.euler : [],
    silo: vaults.silo ? vaults.silo : [],
  }

  // dynamic get vaults list from event logs
  if (vaults.morphoVaultOwners) {
    allVaults.morpho = allVaults.morpho.concat(await getMorphoVaults(api, vaults.morphoVaultOwners))
  }
  if (vaults.eulerVaultOwners) {
    allVaults.euler = allVaults.euler.concat(await getEulerVaults(api, vaults.eulerVaultOwners))
  }
  if (vaults.siloVaultOwners) {
    allVaults.silo = allVaults.silo.concat(await getSiloVaults(api, vaults.siloVaultOwners))
  }

  // excludedVaults: vaults this listing picks up (e.g. through owner discovery) that another listing counts
  if (vaults.excludedVaults) {
    const excluded = new Set(vaults.excludedVaults.map(v => v.toLowerCase()))
    for (const key of Object.keys(allVaults)) allVaults[key] = allVaults[key].filter(v => !excluded.has(v.toLowerCase()))
  }

  // Combine all ERC-4626 vaults (morpho, erc4626, etc.) into a single array
  // This ensures de-duplication works across all ERC-4626 vaults regardless of which array they come from
  const allErc4626Vaults = [
    ...allVaults.morpho,
    ...(vaults.erc4626 || []),
    ...(vaults.mellow || []),
    ...(vaults.turtleclub_erc4626 || []),
  ]

  // Process all ERC-4626 vaults together for proper de-duplication
  const booked = new Set()
  if (allErc4626Vaults.length > 0) {
    await getCuratorTvlErc4626(api, allErc4626Vaults, { booked })
  }

  // Process other vault types separately
  await getCuratorTvlErc4626(api, allVaults.euler, { euler: true, booked })
  await getCuratorTvlErc4626(api, allVaults.silo, { booked })

  // aera.finance vaults
  if (vaults.aera) {
    await getCuratorTvlAeraVault(api, vaults.aera)
  }

  // vesu.xyz vaults
  if (vaults.vesu) {
    await getCuratorTvlVesuVault(api, vaults.vesu)
  }

  // vesu.xyz vaults V2
  if (vaults.vesuV2) {
    await getCuratorTvlVesuVaultV2(api, vaults.vesuV2)
  }

  // turtle.club vaults - boring vaults
  if (vaults.turtleclub) {
    await getCuratorTvlBoringVault(api, vaults.turtleclub)
  }

  // generic Veda boring vaults
  if (vaults.boringVaults) {
    await getCuratorTvlBoringVault(api, vaults.boringVaults)
  }

  // symiotic.fi
  if (vaults.symbiotic) {
    await getCuratorTvlSymbioticVault(api, vaults.symbiotic)
  }

  // upshift.io multiAssetVault (V2)
  if (vaults.upshiftV2) {
    await getCuratorTvlUpshiftV2(api, vaults.upshiftV2)
  }

  // nested 4626 vaults
  if (vaults.nestedVaults) {
    await getNested4626Vaults(api, vaults.nestedVaults)
  }

  // accountable AsyncRedeemVaults - totalAssets() returns idle so use convertToAssets(totalSupply()) instead
  if (vaults.accountableVaults) {
    await getCuratorTvlAccountableVault(api, vaults.accountableVaults)
  }

  // plain ERC20 share tokens whose totalSupply() is the fund's AUM, priced via their own
  // market price (e.g. EtherFi's "Liquid Euro" weEUR)
  if (vaults.midasTokens) {
    await getCuratorTvlMidasToken(api, vaults.midasTokens)
  }

  // aave v4 hubs where the curator is the hub's risk curator
  if (vaults.aaveV4Hubs) {
    await getCuratorTvlAaveV4Hub(api, vaults.aaveV4Hubs)
  }

  const shareVaults = [...booked, ...(vaults.accountableVaults || [])] // only vaults whose reads succeeded
  const otherVaults = ['aera', 'turtleclub', 'boringVaults', 'symbiotic', 'upshiftV2', 'nestedVaults'].flatMap(key => vaults[key] || [])
  await netCrossHoldings(api, shareVaults, [...shareVaults, ...otherVaults])

  return api.getBalances()
}

function getCuratorExport(configs) {
  const startTs = configs.start
    ? (typeof configs.start === 'number' ? configs.start : Math.floor(new Date(configs.start).getTime() / 1000))
    : 0;

  const exportObjects = {
    // these tvl are double count
    doublecounted: true,

    // methodology
    methodology: configs.methodology ? configs.methodology : 'Count all deposited assets in curated vaults.',

    start: configs.start
  }

  for (const [chain, vaultConfigs] of Object.entries(configs.blockchains)) {
    exportObjects[chain] = {
      tvl: async (api) => {
        // prevent attributing tvl to curators before they began curating
        if (startTs && api.timestamp && api.timestamp < startTs) return {};
        return getCuratorTvl(api, vaultConfigs)
      }
    }
  }

  return exportObjects
}

module.exports = {
  getCuratorTvl,
  getCuratorExport,
  kaminoLendVaultTvl,
  getMorphoVaults,
  getCuratorTvlAccountableVault,
  netCrossHoldings,
}
