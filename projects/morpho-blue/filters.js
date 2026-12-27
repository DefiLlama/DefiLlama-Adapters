const abi = require("../helper/abis/morpho.json");
const { config } = require("./config");

// lenders that count their morpho deposits in their own TVL and lend them into a loop on their own token, so the
// same dollars come back to them as new deposits:
// - ethena lends backing against USDe/sUSDe, and the borrowed side is minted into more USDe
// - spark (Liquidity Layer) lends Spark Savings deposits against Spark Savings tokens, and the borrowed side is
//   deposited back into Spark Savings
// Only each lender's pro-rata share of what a vault supplies into those loop markets is subtracted; what the vault
// lends against other collateral or keeps idle stays
// loopCollaterals: collateral tokens of the loop markets the vaults have supplied into. A new pendle PT maturity is
// a new token: add it here when a listed vault starts lending against it

const ETHENA_WALLETS = ['0x2Bf5d9a2326Ad3C5Ef8208F91Af79C3ca1F0F67c']

const loopLenders = {
  ethereum: [{
    label: 'Ethena',
    wallets: ETHENA_WALLETS,
    vaults: [
      '0xBeEFC1CDAfc5b4a649b54D07AFc6bF0f75C6F4E2', // USDtB vault
      '0xb576765fb15505433af24fee2c0325895c559fb2', // Sentora PYUSD Main (senPYUSDmain)
      '0x6dc58a0fdfc8d694e571dc59b9a52eeea780e6bf', // Sentora RLUSD Main (senRLUSDv2)
    ],
    loopCollaterals: [
      '0x4c9EDD5852cd905f086C759E8383e09bff1E68B3', // USDe
      '0x9D39A5DE30e57443BfF2A8307A4256c8797A3497', // sUSDe
      '0x917459337CaAC939D41d7493B3999f571D20D667', // PT-USDe-31JUL2025
      '0x3b3fB9C57858EF816833dC91565EFcd85D96f634', // PT-sUSDE-31JUL2025
      '0xBC6736d346a5eBC0dEbc997397912CD9b8FAe10a', // PT-USDe-25SEP2025
      '0x9F56094C450763769BA0EA9Fe2876070c0fD5F77', // PT-sUSDE-25SEP2025
      '0x62C6E813b9589C3631Ba0Cdb013acdB8544038B7', // PT-USDe-27NOV2025
      '0xe6A934089BBEe34F832060CE98848359883749B3', // PT-sUSDE-27NOV2025
      '0x5A19fa369F2895dCD8d2cEE62E4Ceae58eF92BBb', // PT-sUSDE-13AUG2026
    ],
  }],
  robinhood: [{
    label: 'Ethena',
    wallets: ETHENA_WALLETS,
    vaults: [
      '0xbEeFF0fb1Dc19344A87b8479dAb60A2e16160737', // USDG vault
    ],
    loopCollaterals: [
      '0x5d3a1Ff2b6BAb83b63cd9AD0787074081a52ef34', // USDe
    ],
  }],
  xlayer: [{
    label: 'Spark',
    // Spark Liquidity Layer allocators: ALM proxy, freezable ALM proxy, PAU ALM proxy of spUSDC
    wallets: [
      '0x83A914C361bB729EB6BEBC8C7bA993667A0E6Df8',
      '0x9449ed367C60ea757544fd990B57e1C2D0Ec3A94',
      '0xe6D5d041Fc5e7fDD0A53C13e78a1cc7e4ffCb667',
    ],
    vaults: [
      '0xDb6C283f8026a2D1D69b90464011baFB0A1090F4', // Spark Blue Chip USDC
    ],
    loopCollaterals: [
      '0xf90E63079D97a0A1f479b2b168457F420CAFf6ba', // spUSDC (Spark Savings USDC)
      // '0x79fa5824C20a769639d5F80A0B16ad29fF226Dfc', // spUSDG (Spark Savings USDG)
    ],
  }],
}

const subtractLoopLenderDeposits = async (api, markets, marketInfos) => {
  if (!loopLenders[api.chain]) return
  const { morphoBlue } = config[api.chain]

  for (const { label, wallets, vaults, loopCollaterals } of loopLenders[api.chain]) {
    const collateralSet = new Set(loopCollaterals.map(t => t.toLowerCase()))
    const loopMarkets = markets
      .map((id, i) => ({ id, loanToken: marketInfos[i].loanToken, collateral: marketInfos[i].collateralToken.toLowerCase() }))
      .filter(m => collateralSet.has(m.collateral))
    if (!loopMarkets.length) continue
    const marketDatas = await api.multiCall({ target: morphoBlue, calls: loopMarkets.map(m => m.id), abi: abi.morphoBlueFunctions.market })

    // permitFailure: on a backfill a listed vault may not exist yet at that block
    const totalSupplies = await api.multiCall({ abi: 'erc20:totalSupply', calls: vaults, permitFailure: true })
    const lenderBalances = await api.multiCall({ abi: 'erc20:balanceOf', calls: vaults.flatMap(target => wallets.map(w => ({ target, params: [w] }))), permitFailure: true })
    // a Vault V2 supplies through its adapters, a MetaMorpho (V1) vault supplies by itself
    const adapterCounts = await api.multiCall({ abi: 'uint256:adaptersLength', calls: vaults, permitFailure: true })

    for (const [i, vault] of vaults.entries()) {
      const totalSupply = BigInt(totalSupplies[i] ?? 0)
      const lenderShares = lenderBalances.slice(i * wallets.length, (i + 1) * wallets.length).reduce((sum, b) => sum + BigInt(b ?? 0), 0n)
      if (totalSupply === 0n || lenderShares === 0n) continue

      const adapters = adapterCounts[i] ? await api.multiCall({ target: vault, abi: 'function adapters(uint256) view returns (address)', calls: [...Array(Number(adapterCounts[i])).keys()] }) : []
      const holders = [vault, ...adapters]
      const calls = loopMarkets.flatMap(m => holders.map(holder => ({ params: [m.id, holder] })))
      const positions = await api.multiCall({ target: morphoBlue, calls, abi: abi.morphoBlueFunctions.position })

      loopMarkets.forEach((m, j) => {
        const { totalSupplyAssets, totalSupplyShares } = marketDatas[j]
        if (BigInt(totalSupplyShares) === 0n) return
        const supplyShares = positions.slice(j * holders.length, (j + 1) * holders.length).reduce((sum, p) => sum + BigInt(p.supplyShares), 0n)
        const vaultSupplied = supplyShares * BigInt(totalSupplyAssets) / BigInt(totalSupplyShares)
        const lenderSupplied = vaultSupplied * lenderShares / totalSupply
        if (lenderSupplied === 0n) return
        console.log(`${label} loop - subtracting ${lenderSupplied} of ${m.loanToken} (vault ${vault}, market ${m.id}) from TVL`)
        api.add(m.loanToken, -Number(lenderSupplied))
      })
    }
  }
}

module.exports = { subtractLoopLenderDeposits }
