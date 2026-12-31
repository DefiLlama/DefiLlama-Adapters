const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokensExport } = require("../helper/unwrapLPs");

async function styTvl(api) {
  const protocols = [
    '0x555ad3261c0eD6119Ab291b8dC383111d83C67c7',
    '0xB5eD29BCf541aebcb3ee179cb590d92D3d9F9445',
    '0xE092612505661721053fA22b2D40fD6ae1eA87c2'
  ]

  const tokensAndOwners = []

  // asset tokens of every protocol, then the vaults of every (protocol, asset)
  const assetLists = await api.multiCall({ abi: 'address[]:assetTokens', calls: protocols, permitFailure: true })
  const vaultCalls = []
  assetLists.forEach((assets, i) => (assets || []).forEach(asset => vaultCalls.push({ target: protocols[i], params: asset })))
  const vaultArrays = await api.multiCall({ abi: 'function getVaultAddresses(address) view returns (address[])', calls: vaultCalls, permitFailure: true })

  // expandedAssets[i] is the asset of vaults[i]
  const expandedAssets = []
  const vaults = []
  vaultArrays.forEach((vaultArray, i) => (vaultArray || []).forEach(vault => {
    expandedAssets.push(vaultCalls[i].params)
    vaults.push(vault)
  }))

  const assetBals = await api.multiCall({ abi: 'uint256:assetBalance', calls: vaults, permitFailure: true })
  vaults.forEach((_, i) => { if (assetBals[i]) api.add(expandedAssets[i], assetBals[i]) })

  // redeem pool of every epoch of every vault (epoch ids start at 1)
  const epochInfoAbi = 'function epochInfoById(uint256 epochId) public view returns (uint256 epochId, uint256 startTime, uint256 duration, address redeemPool, address stakingBribesPool, address adhocBribesPool)'
  const epochCounts = await api.multiCall({ abi: 'uint256:epochIdCount', calls: vaults, permitFailure: true })
  const epochCalls = []
  const epochAssets = []
  epochCounts.forEach((count, i) => {
    for (let epochId = 1; epochId <= +(count || 0); epochId++) {
      epochCalls.push({ target: vaults[i], params: epochId })
      epochAssets.push(expandedAssets[i])
    }
  })
  const epochInfos = await api.multiCall({ abi: epochInfoAbi, calls: epochCalls, permitFailure: true })
  epochInfos.forEach((info, i) => {
    if (info?.redeemPool && info.redeemPool !== ADDRESSES.null) tokensAndOwners.push([epochAssets[i], info.redeemPool])
  })

  // vualt v2
  const btHooks = {
    // stApl Vault (bt:hooks)
    '0x3bb7dc96832f8f98b8aa2e9f2cc88a111f96a118': ['0x110477af9ac7837fd0e8a1b917982fd6065eba88']
  }
  const bts = Object.keys(btHooks)
  const tokenpots = await api.multiCall({ abi: 'address:tokenPot', calls: bts, permitFailure: true })
  const tokenIns = await api.multiCall({ abi: 'address[]:getTokensIn', calls: bts, permitFailure: true })
  bts.forEach((bt, i) => {
    // getTokensIn returns a list of tokens per vault
    for (const token of tokenIns[i] || []) {
      if (tokenpots[i]) tokensAndOwners.push([token, tokenpots[i]])
      for (const hook of btHooks[bt]) tokensAndOwners.push([token, hook])
    }
  })
  return api.sumTokens({ tokensAndOwners, permitFailure: true })
}

module.exports = {
  blast: {
    tvl: sumTokensExport({ 
      owners: [
        '0xDC3985196D263E5259AB946a4b52CEDCBaDC1390', // $ETH vault's token pot
        '0xfD7D3d51b081FBeA178891839a9FEd5ca7896bDA', // $ETH vault's pty pool buy low
        '0x2F5007df87c043552f3c6b6e5487B2bDc92F0232', // $ETH vault's pty pool sell high
        '0x05c061126A82DC1AfF891b9184c1bC42D380a2ff',  // $USDB vault's token pot
        '0x7063ea2dBa364aCd9135752Da5395ac7CD12313D', // $ETH V2 vault's token pot
        '0x3ee083573FceA8c015dcbfC7a51777B5770cbe64', // $ETH V2 vault's pty pool buy low
        '0x39db7083C97d2C298C1A88fD27b0bd1C9c9f6fa8', // $ETH V2 vault's pty pool sell high
        '0x565e325B7197d6105b0Ee74563ea211Cc838e2c3',  // $USDB V2 vault's token pot
        '0x4A084b06eFdB44e9fB26Eac29334E4808BA65A32', // $weETH plain vault
      ],
      tokens: [
        ADDRESSES.null,  // $ETH
        ADDRESSES.blast.USDB,  // $USDB
        ADDRESSES.blast.weETH  // weETH
      ],
    }),
  },
  sty: { tvl: styTvl }
};