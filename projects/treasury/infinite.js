const { treasuryExports } = require("../helper/treasury");
const { sumTokens2 } = require("../helper/unwrapLPs");

const TREASURY = "0xb5dB6e5a301E595B76F40319896a8dbDc277CEfB" // DAO Safe (same address on every chain)
const DAO_GAS_SAFE = "0x1E2cD0E5905AFB73a67c497D82be271Cc65302Eb" // DAO gas Safe, owned by the DAO Safe; receives API execution fees
const owners = [TREASURY, DAO_GAS_SAFE]

// ITP, the protocol token; Optimism is the only official deployment
const ITP = { optimism: "0x0a7B751FcDBBAA8BB988B9217ad5Fb5cfe7bf7A0" }

// Aero v2 auto-compounder factories; the DAO holds shares of the official vaults
const AERO_FACTORIES = {
  optimism: "0x337Fe450bCD603B1c637AB0F4C073d926a1aE3Dc",
  base: "0xB60ce95161506EeC22A2D68A784DD21cf78adcA9",
}

const VELODROME_RELAYER = "0x865e21A07d0915b72488860c3f3961f25e2c9347"
const ITP_VELO_LP = "0xC04754F8027aBBFe9EeA492C9cC78b66946a07D1"
const DHT = {
  ethereum: "0xca1207647ff814039530d7d35df0e1dd2e91fa84",
  arbitrum: "0x8038f3c971414fd1fc220ba727f2d4a0fc98cb65",
  optimism: "0xaf9fe3b5ccdae78188b1f8b9a49da7ae9510f151",
  polygon: "0x8c92e38eca8210f4fcbf17f0951b198dd7668292",
  base: "0x54bc229d1cb15f8b6415efeab4290a40bc8b7d84",
}
const AUTO_COMPOUNDER_VAULTS = [
  { vault: "0x569D92f0c94C04C74c2f3237983281875D9e2247", lp: "0xC04754F8027aBBFe9EeA492C9cC78b66946a07D1" }, // ITP/VELO
  { vault: "0xFCEa66a3333a4A3d911ce86cEf8Bdbb8bC16aCA6", lp: "0x3d5cbc66c366a51975918a132b1809c34d5c6fa2" }, // ITP/DHT
  { vault: "0x2811a577cf57A2Aa34e94B0Eb56157066717563f", lp: "0xdAD7B4C48b5B0BE1159c674226BE19038814eBf6" }, // ITP/wstETH
  { vault: "0x8A2e22BdA1fF16bdEf27b6072e087452fa874b69", lp: "0x79F1af622FE2C636a2d946F03A62D1DfC8cA6de4" }, // ITP/OP
  { vault: "0x3092F8dE262F363398F15DDE5E609a752938Cc11", lp: "0x93e40C357C4Dc57b5d2B9198a94Da2bD1C2e89cA" }, // ITP/WBTC
  { vault: "0xC4628802a42F83E5bce3caB05A4ac2F6E485F276", lp: "0xB84C932059A49e82C2c1bb96E29D59Ec921998Be" }, // ITP/USDC
]

const DHEDGE_FACTORY = {
  optimism: "0x5e61a079A178f0E5784107a4963baAe0c5a680c6",
  arbitrum: "0xffFb5fB14606EB3a548C113026355020dDF27535",
  polygon: "0xfdc7b8bFe0DD3513Cc669bB8d601Cb83e2F69cB0",
  base: "0x49Afe3abCf66CF09Fab86cb1139D8811C8afe56F",
  ethereum: "0x96D33bCF84DdE326014248E2896F79bbb9c13D6d",
}

async function relayerTvl(api) {
  // Convert DAO acITP share balances into underlying LP balances so autocompounding
  // growth is reflected in treasury balances.
  for (const { vault, lp } of AUTO_COMPOUNDER_VAULTS) {
    const [rawDaoShares, rawTotalShares, rawVaultLpBalance] = await api.batchCall([
      { target: vault, abi: 'erc20:balanceOf', params: TREASURY },
      { target: vault, abi: 'erc20:totalSupply' },
      { target: vault, abi: 'uint256:balance' },
    ])
    const daoShares = BigInt(rawDaoShares || 0)
    const totalShares = BigInt(rawTotalShares || 0)
    const vaultLpBalance = BigInt(rawVaultLpBalance || 0)
    if (totalShares === 0n || daoShares === 0n || vaultLpBalance === 0n) continue

    const daoLpBalance = daoShares * vaultLpBalance / totalShares
    if (daoLpBalance === 0n) continue
    api.removeTokenBalance(vault)
    api.add(lp, daoLpBalance.toString())
  }

  // Count only DAO-owned relayer position, not aggregate user deposits in the relayer.
  const daoShares = await api.call({ target: VELODROME_RELAYER, abi: 'erc20:balanceOf', params: [TREASURY] })
  api.add(ITP_VELO_LP, daoShares)
  return sumTokens2({ api, resolveLP: true })
}

async function dhedgeTvl(api) {
  const factory = DHEDGE_FACTORY[api.chain]
  if (!factory) return api.getBalances()

  const allVaults = await api.call({ abi: 'function getDeployedFunds() view returns (address[])', target: factory })
  const calls = allVaults.flatMap(v => owners.map(owner => ({ target: v, params: [owner] })))
  const balances = await api.multiCall({ abi: 'erc20:balanceOf', calls, permitFailure: true })

  const held = balances.map((bal, i) => ({ vault: calls[i].target, bal })).filter(({ bal }) => bal && BigInt(bal) > 0n)
  if (!held.length) return api.getBalances()

  const summaries = await api.multiCall({ abi: 'function getFundSummary() view returns (tuple(string name, uint256 totalSupply, uint256 totalFundValue))', calls: held.map(h => h.vault), permitFailure: true })

  summaries.forEach((s, i) => {
    if (!s?.totalSupply || s.totalSupply === '0') return
    api.addUSDValue(held[i].bal / s.totalSupply * s.totalFundValue / 1e18)
  })
  return api.getBalances()
}

// DAO-held shares of Aero v2 auto-compounder vaults, converted to the pool LP they redeem for
async function aeroVaultTvl(api) {
  const factory = AERO_FACTORIES[api.chain]
  if (!factory) return
  const count = await api.call({ target: factory, abi: 'uint256:vaultCount' })
  const vaults = await api.multiCall({ target: factory, abi: 'function vaults(uint256) view returns (address)', calls: Array.from({ length: Number(count) }, (_, i) => i) })
  if (!vaults.length) return
  const calls = vaults.flatMap(vault => owners.map(owner => ({ target: vault, params: [owner] })))
  const shares = await api.multiCall({ abi: 'erc20:balanceOf', calls })
  const held = calls.map((c, i) => ({ vault: c.target, shares: shares[i] })).filter(h => BigInt(h.shares) > 0n)
  if (!held.length) return
  const [lps, assets] = await Promise.all([
    api.multiCall({ abi: 'address:asset', calls: held.map(h => h.vault) }),
    api.multiCall({ abi: 'function convertToAssets(uint256) view returns (uint256)', calls: held.map(h => ({ target: h.vault, params: [h.shares] })) }),
  ])
  held.forEach((h, i) => {
    api.removeTokenBalance(h.vault)
    api.add(lps[i], assets[i])
  })
}

const config = {}
const chains = ['ethereum', 'arbitrum', 'optimism', 'polygon', 'base']
chains.forEach(chain => {
  config[chain] = { owners, resolveLP: true, ownTokens: ITP[chain] ? [ITP[chain]] : [], tokens: [DHT[chain]] }
})

const exportObj = treasuryExports(config)
chains.forEach(chain => {
  const baseTvl = exportObj[chain].tvl
  exportObj[chain].tvl = async (api) => {
    await baseTvl(api)
    await dhedgeTvl(api)
    await aeroVaultTvl(api)
    if (chain === 'optimism') await relayerTvl(api)
    return sumTokens2({ api, resolveLP: true })
  }
})

module.exports = exportObj
module.exports.methodology = "Tracks the Infinite Trading DAO Safe and DAO gas Safe on Ethereum, Optimism, Base, Arbitrum and Polygon: token balances, the DAO's own relayer and Velodrome auto-compounder LP on Optimism, its shares of Aero v2 auto-compounder vaults (as the LP they redeem for), and its shares of dHEDGE vaults. ITP, the protocol's own token, is reported separately as own tokens."
