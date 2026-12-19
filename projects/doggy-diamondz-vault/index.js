// Doggy Diamondz Vault: on-chain index baskets and savings bonds.
// Baskets (ShadowBasket) hold their component tokens directly; tokens() lists them.
// Bonds (ShadowBond) put USDC principal into one ERC-4626 vault (VAULT) and hold its shares; the shares are reported as held.
// Basket list: https://launchpad-api.diamondz.one/v1/baskets
const config = {
  arbitrum: {
    baskets: ['0xC98600A61a1231ed9CD17e0A76cA906c41ABf103', '0xe5A8B910B0fEC5EC65569eca442d20e062233e03'],
    bonds: [
      '0xd2F63C8ce8c368E771FEC8aCDf5F9C3a82F6525C', // sSAVE
      '0xf5684dcCed1192aaD97E20eFc4952c40909429BD', // sAAVE
      '0x8C46BF48D2B073318Cd331d84A1991b46451ECBf', // sFLUID
      '0xF58c21729397268cFc4308652521ab139885fb34', // sGLVG
      '0xaa0Fb7De8a0f199fb7c4B3d420C531d7918CF0b2', // sGLVE
    ],
  },
  base: {
    baskets: [
      '0xFD5250DEBe7F35ad74d921565eE2bB818c1e45F4', '0x262354001dF2e8b659a0D951fF6315c24E7BFbDD', '0x6ab0146A6266189037854c36EcafA1f8A7f54ebd',
      '0xab6C7DaC175Aa2c7E0E6465fdAA25069a3dAEa05', '0xa847512a4044Db833E580eCC2DB1B1BA07F83167', '0xE25b2F45e31e67712F9fb8C3b42ae3a1138D86bd',
      '0xf3C91e0a008eE77AE134d6ef7E0054FeF6eDD2d8',
    ],
    bonds: ['0xDB5d2b81d1fEa036b1c443053690381B634aA23C'], // sGAUNT
  },
  robinhood: {
    baskets: ['0x7fCaB7F732E45eff5A0E85f9cBF035881F19cD8C', '0x7DA8C5b887D616ba526f092906398ba8971e75c5', '0xB234cF17241881766703669d0525Ec934E09C672', '0x35feD17A45990883b507f28822a5735a349577A2'],
    // ERC-4626 vault shares the coins service has no price for: counted as the asset they redeem for
    unwrap: ['0xceE31849648C23D1e0Db9Dda29303af0Fa3B9175'], // dsUSDG (Morpho vault of USDG)
  },
  hyperliquid: {
    bonds: ['0xA01e6fB4E402A738275cdc01388C0faf3eC5c59A'], // sHLP
  },
}

async function tvl(api) {
  const { baskets = [], bonds = [], unwrap = [] } = config[api.chain]
  if (baskets.length) {
    const tokens = await api.multiCall({ abi: 'address[]:tokens', calls: baskets })
    const skip = new Set(unwrap.map((a) => a.toLowerCase()))
    await api.sumTokens({ ownerTokens: baskets.map((b, i) => [tokens[i].filter((t) => !skip.has(t.toLowerCase())), b]) })
    for (const vault of unwrap) {
      const owners = baskets.filter((_, i) => tokens[i].some((t) => t.toLowerCase() === vault.toLowerCase()))
      if (!owners.length) continue
      const shares = await api.multiCall({ abi: 'erc20:balanceOf', target: vault, calls: owners })
      const assets = await api.multiCall({ abi: 'function convertToAssets(uint256) view returns (uint256)', target: vault, calls: shares })
      const asset = await api.call({ abi: 'address:asset', target: vault })
      api.add(asset, assets)
    }
  }
  if (bonds.length) {
    const vaults = await api.multiCall({ abi: 'address:VAULT', calls: bonds })
    await api.sumTokens({ tokensAndOwners: bonds.map((b, i) => [vaults[i], b]) }) // vault shares, priced by the coins service
  }
  return api.getBalances()
}

module.exports = {
  doublecounted:true,
  methodology: 'TVL is the tokens held by each Doggy Diamondz Vault basket, plus the ERC-4626 vault shares held by each savings bond.',
  start: '2026-12-02',
}

Object.keys(config).forEach(chain => {
  module.exports[chain] = { tvl }
})
