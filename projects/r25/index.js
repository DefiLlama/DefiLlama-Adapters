const ethers = require('ethers')
const { getLogs2 } = require('../helper/cache/getLogs')
const { sumTokens2 } = require('../helper/unwrapLPs')
const { nullAddress } = require('../helper/tokenMapping')
const sui = require('../helper/chain/sui')
const seededCuratorVaults = require('./curatorVaults.json')

const RCUSDP_STAKING_POOL = '0x64202e28c99a2036134788b750d3223b02f9b3c29b603e3e21e60a41289e395f'
const RCUSD_DECIMALS = 6

const CURRENT_PRODUCT_FACTORY = '0x70de0086e747a478dc540e231af3da929f07dc12'
const CURATOR_LOG_CHECKPOINT = 26160000
const MAX_LOG_BLOCK_SPAN = 9000
const COMPONENT_INSTALLED_ABI =
  'event ComponentInstalled(bytes32 indexed productId, bytes32 indexed instanceId, bytes32 indexed moduleId, bytes32 componentId, address component, address implementation, uint8 model, bytes metadata)'
const COMPONENT_VAULT = ethers.id('vault.component.vault').toLowerCase()

const rpcVaults = [
  { vault: '0x1c2bc8b553d9a7e61f7531a3a4bf2162f4569268', deployBlock: 5366504 }, // vRPCWeeklyVault
  { vault: '0x94f7ebc6ae0819a4b4e231ae6ddaaf9bfd2a1a86', deployBlock: 5366516 }, // vRPCQuarterlyVault
  { vault: '0xee26bb0989691735c997dfdc49a4a607f75e190b', deployBlock: 5366535 }, // vRPCSemiYearlyVault
  { vault: '0xf4419782c6c33c430ca2b566353d65e4951c93c6', deployBlock: 18252909 }, // vRPCAkuVault
]

// these keep their assets in an escrow, partly as shares of the vRPC vaults
const escrowVaults = [
  { vault: '0x39976f3Ef143a5824d4E4c28c204d556113dCF7f', deployBlock: 5383168 }, // pCreditVault
  { vault: '0xd0428799fbc35557834d33121ba4472692c8908a', deployBlock: 11777510 }, // apcVault
  { vault: '0x921974d7b1a2dbaccaf5ba893a3a1500638cea6b', deployBlock: 18340491 }, // axilpot
]

const otherVaults = [
  { vault: '0x6Ce4bc043398Ac40392d1E063328048072b2075d', deployBlock: 14244802 }, // hybVault
]

const standaloneVaultSet = new Set(
  [...rpcVaults, ...escrowVaults, ...otherVaults].map(({ vault }) => vault.toLowerCase())
)

const isValidAddress = (addr) =>
  typeof addr === 'string' && addr.toLowerCase() !== nullAddress

const activeAt = (list, block) =>
  list.filter(({ deployBlock }) => block >= deployBlock).map(({ vault }) => vault.toLowerCase())

async function getNewCuratorVaults(api, block) {
  if (block < CURATOR_LOG_CHECKPOINT) return []
  const baseOpts = {
    api,
    target: CURRENT_PRODUCT_FACTORY,
    eventAbi: COMPONENT_INSTALLED_ABI,
    onlyArgs: true,
  }

  let logs
  try {
    logs = await getLogs2({ ...baseOpts, fromBlock: CURATOR_LOG_CHECKPOINT, toBlock: block })
  } catch {
    // Pharos public RPCs cap eth_getLogs at 10,000 blocks when cache is cold
    logs = []
    for (let cur = CURATOR_LOG_CHECKPOINT; cur <= block; cur += MAX_LOG_BLOCK_SPAN) {
      const end = Math.min(cur + MAX_LOG_BLOCK_SPAN - 1, block)
      const chunk = await getLogs2({ ...baseOpts, fromBlock: cur, toBlock: end, skipCache: true })
      logs.push(...chunk)
    }
  }

  return logs
    .filter((log) => log.componentId.toLowerCase() === COMPONENT_VAULT && isValidAddress(log.component))
    .map((log) => log.component.toLowerCase())
}

async function pharosTvl(api) {
  // one block for every read: the subtraction below needs supplies and balances from the same state
  const block = await api.getBlock()
  const activeRpcVaults = activeAt(rpcVaults, block)
  const activeEscrowVaults = activeAt(escrowVaults, block)
  const activeOtherVaults = activeAt(otherVaults, block)
  const activeStandaloneDirect = [...activeEscrowVaults, ...activeOtherVaults]

  const newCuratorVaults = await getNewCuratorVaults(api, block)
  const activeCuratorVaults = [
    ...new Set([...activeAt(seededCuratorVaults, block), ...newCuratorVaults]),
  ].filter((vault) => !standaloneVaultSet.has(vault))

  // Query raw totalAssets first so uninitialized / empty Curator 2.0 vaults skip extra metadata calls
  const [standaloneDirectAssets, standaloneDirectTotals, standaloneDirectShares, standaloneEscrows, rpcAssets, rpcTotals, rpcSupplies, curatorRawTotals] =
    await Promise.all([
      activeStandaloneDirect.length
        ? api.multiCall({ abi: 'address:asset', calls: activeStandaloneDirect })
        : [],
      activeStandaloneDirect.length
        ? api.multiCall({ abi: 'uint256:totalAssets', calls: activeStandaloneDirect })
        : [],
      activeStandaloneDirect.length
        ? api.multiCall({ abi: 'address:share', calls: activeStandaloneDirect, permitFailure: true })
        : [],
      activeEscrowVaults.length
        ? api.multiCall({ abi: 'address:escrow', calls: activeEscrowVaults })
        : [],
      activeRpcVaults.length
        ? api.multiCall({ abi: 'address:asset', calls: activeRpcVaults })
        : [],
      activeRpcVaults.length
        ? api.multiCall({ abi: 'uint256:totalAssets', calls: activeRpcVaults })
        : [],
      activeRpcVaults.length
        ? api.multiCall({ abi: 'erc20:totalSupply', calls: activeRpcVaults })
        : [],
      activeCuratorVaults.length
        ? api.multiCall({ abi: 'uint256:totalAssets', calls: activeCuratorVaults, permitFailure: true })
        : [],
    ])

  const nonZeroCurators = []
  activeCuratorVaults.forEach((vault, i) => {
    if (curatorRawTotals[i] != null && BigInt(curatorRawTotals[i]) > 0n) {
      nonZeroCurators.push({ vault, totalAssets: BigInt(curatorRawTotals[i]) })
    }
  })

  const nonZeroCuratorAddrs = nonZeroCurators.map((v) => v.vault)
  const [curatorAssets, curatorShares, curatorEscrows, curatorAccountants] = nonZeroCuratorAddrs.length
    ? await Promise.all([
        api.multiCall({ abi: 'address:asset', calls: nonZeroCuratorAddrs }),
        api.multiCall({ abi: 'address:share', calls: nonZeroCuratorAddrs, permitFailure: true }),
        api.multiCall({ abi: 'address:escrow', calls: nonZeroCuratorAddrs }),
        api.multiCall({ abi: 'address:accountant', calls: nonZeroCuratorAddrs }),
      ])
    : [[], [], [], []]

  // Unified registry of every active vault with positive TVL
  const vaultMap = new Map()
  const shareToVault = new Map()

  const registerVault = (vault, { asset, totalAssets, shareToken, totalSupply }) => {
    if (totalAssets <= 0n) return
    if (!isValidAddress(asset)) throw new Error(`Invalid asset address for vault ${vault}`)
    const share = isValidAddress(shareToken) ? shareToken.toLowerCase() : vault
    vaultMap.set(vault, {
      vault,
      asset: asset.toLowerCase(),
      totalAssets,
      shareToken: share,
      totalSupply: totalSupply ?? null,
    })
    shareToVault.set(vault, vault)
    shareToVault.set(share, vault)
  }

  activeStandaloneDirect.forEach((vault, i) => {
    registerVault(vault, {
      asset: standaloneDirectAssets[i],
      totalAssets: BigInt(standaloneDirectTotals[i]),
      shareToken: standaloneDirectShares[i],
    })
  })

  activeRpcVaults.forEach((vault, i) => {
    registerVault(vault, {
      asset: rpcAssets[i],
      totalAssets: BigInt(rpcTotals[i]),
      shareToken: vault,
      totalSupply: BigInt(rpcSupplies[i]),
    })
  })

  nonZeroCurators.forEach((entry, i) => {
    registerVault(entry.vault, {
      asset: curatorAssets[i],
      totalAssets: entry.totalAssets,
      shareToken: curatorShares[i],
    })
  })

  // Collect all cross-vault share holdings to deduct once per child vault:
  // 1) Counted R25 escrowVaults holding vRPC vault shares
  const overlapKeySet = new Set()
  const overlapChecks = []
  const addOverlapCheck = (targetVault, token, holder) => {
    if (!isValidAddress(token) || !isValidAddress(holder)) return
    const t = token.toLowerCase()
    const h = holder.toLowerCase()
    const key = `${t}:${h}`
    if (overlapKeySet.has(key)) return
    overlapKeySet.add(key)
    overlapChecks.push({ targetVault, token: t, holder: h })
  }

  const validStandaloneEscrows = activeEscrowVaults
    .map((vault, i) => ({ vault, escrow: standaloneEscrows[i] }))
    .filter(({ vault, escrow }) => vaultMap.has(vault) && isValidAddress(escrow))
    .map(({ escrow }) => escrow)
  for (const rpcVault of activeRpcVaults) {
    if (!vaultMap.has(rpcVault)) continue
    for (const escrow of validStandaloneEscrows) {
      addOverlapCheck(rpcVault, rpcVault, escrow)
    }
  }

  // 2) Counted Curator 2.0 vaults holding shares of any tracked R25 or Curator 2.0 vault via navOracle.positionAssets()
  const curatorWithAccountant = nonZeroCurators
    .map((entry, i) => ({
      vault: entry.vault,
      escrow: curatorEscrows[i],
      accountant: curatorAccountants[i],
    }))
    .filter((x) => vaultMap.has(x.vault) && isValidAddress(x.escrow) && isValidAddress(x.accountant))

  if (curatorWithAccountant.length) {
    const navOracles = await api.multiCall({
      abi: 'address:navOracle',
      calls: curatorWithAccountant.map((x) => x.accountant),
    })
    const oracleEntries = curatorWithAccountant
      .map((x, i) => ({ ...x, navOracle: navOracles[i] }))
      .filter((x) => isValidAddress(x.navOracle))

    if (oracleEntries.length) {
      const posAssetsList = await api.multiCall({
        abi: 'address[]:positionAssets',
        calls: oracleEntries.map((x) => x.navOracle),
      })
      oracleEntries.forEach((entry, i) => {
        const tokens = posAssetsList[i]
        if (!Array.isArray(tokens)) {
          throw new Error(`Invalid positionAssets result for navOracle ${entry.navOracle}`)
        }
        for (const token of tokens) {
          if (!isValidAddress(token)) continue
          const targetVault = shareToVault.get(token.toLowerCase())
          if (targetVault && targetVault !== entry.vault) {
            addOverlapCheck(targetVault, token, entry.escrow)
          }
        }
      })
    }
  }

  const heldSharesByVault = new Map()
  if (overlapChecks.length) {
    const heldBalances = await api.multiCall({
      abi: 'erc20:balanceOf',
      calls: overlapChecks.map(({ token, holder }) => ({ target: token, params: holder })),
    })
    overlapChecks.forEach(({ targetVault, token, holder }, i) => {
      if (heldBalances[i] == null) {
        throw new Error(`Failed to read overlap balanceOf(${holder}) on ${token}`)
      }
      const bal = BigInt(heldBalances[i])
      if (bal > 0n) {
        heldSharesByVault.set(targetVault, (heldSharesByVault.get(targetVault) ?? 0n) + bal)
      }
    })
  }

  // Resolve totalSupply for any non-RPC vault that has shares held by another tracked vault
  const vaultsNeedingSupply = [...heldSharesByVault.keys()]
    .map((v) => vaultMap.get(v))
    .filter((info) => info && info.totalSupply === null)

  if (vaultsNeedingSupply.length) {
    const extraSupplies = await api.multiCall({
      abi: 'erc20:totalSupply',
      calls: vaultsNeedingSupply.map((info) => info.shareToken),
    })
    vaultsNeedingSupply.forEach((info, i) => {
      if (extraSupplies[i] == null) {
        throw new Error(`Failed to read totalSupply for share token ${info.shareToken}`)
      }
      info.totalSupply = BigInt(extraSupplies[i])
    })
  }

  // Convert free (externally held) shares to underlying assets for vaults with internal cross-holdings
  const convertQueue = []
  for (const info of vaultMap.values()) {
    const held = heldSharesByVault.get(info.vault) ?? 0n
    if (held === 0n) {
      api.add(info.asset, info.totalAssets.toString())
      continue
    }
    if (info.totalSupply == null) {
      throw new Error(`Missing totalSupply for vault ${info.vault} with internal holdings`)
    }
    if (info.totalSupply <= held) continue
    const freeShares = info.totalSupply - held
    convertQueue.push({ info, freeShares })
  }

  if (convertQueue.length) {
    const converted = await api.multiCall({
      abi: 'function convertToAssets(uint256) view returns (uint256)',
      calls: convertQueue.map(({ info, freeShares }) => ({
        target: info.vault,
        params: freeShares.toString(),
      })),
      permitFailure: true,
    })
    convertQueue.forEach(({ info, freeShares }, i) => {
      const assets =
        converted[i] != null
          ? BigInt(converted[i])
          : (info.totalAssets * freeShares) / info.totalSupply
      if (assets > 0n) api.add(info.asset, assets.toString())
    })
  }

  return sumTokens2({ api })
}

// rcUSD total supply includes unstaked tokens, so vault TVL is PoolInner.staked.
async function tvl(api) {
  const pool = await sui.getObject(RCUSDP_STAKING_POOL)
  const versioned = pool.fields.inner.fields
  const inner = await sui.getDynamicFieldObject(versioned.id.id, versioned.version, { idType: 'u64' })
  api.addUSDValue(Number(inner.fields.value.fields.staked) / 10 ** RCUSD_DECIMALS)
}

module.exports = {
  methodology:
    'TVL represents the total value of assets held within R25 vaults (standalone RWA vaults and Curator 2.0 vaults) on Pharos, plus staked rcUSD in the rcUSDp vault on Sui (valued at the rcUSD face value of 1 USD). Vault shares held by other tracked R25 or Curator 2.0 vault escrows are deducted so nested positions are counted once.',
  pharos: { tvl: pharosTvl },
  sui: { tvl },
}
