const ADDRESSES = require('./helper/coreAssets.json')
const { staking } = require("./helper/staking.js");
const { aaveExports } = require('./helper/aave.js');
const sdk = require('@defillama/sdk');
const methodologies = require("./helper/methodologies.js");

// Staking TVLs
const agaveTokenAddress = ADDRESSES.xdai.AGVE
const agaveStakingContract = '0x610525b415c1BFAeAB1a3fc3d85D87b92f048221'

const addressesProviderRegistryXDAI = "0x4BaacD04B13523D5e81f398510238E7444E11744"
const protocolDataHelper = '0x24dCbd376Db23e4771375092344f5CbEA3541FC0'

const addressesProviderRegistryXDAI_old = "0xa5E80AEAa020Ae41b1cBEe75dE7826297F7D803E"
const protocolDataHelper_old = '0xa874f66342a04c24b213BF0715dFf18818D24014'
const exportsV1 = aaveExports('', addressesProviderRegistryXDAI, undefined, [protocolDataHelper])
const exportsV2 = aaveExports('', addressesProviderRegistryXDAI_old, undefined, [protocolDataHelper_old])

const WETH = '0x6a023ccd1ff6f2045c3309768ead9e68f978f6e1'

async function borrowedV1(api) {
  const balances = await exportsV1.borrowed(api)
  // WETH stable debt compounds at an astronomical averageStableBorrowRate (~1.89e11 RAY),
  // inflating borrowed WETH well past total WETH supply on Gnosis Chain (~2,364 WETH).
  Object.keys(balances).forEach((key) => {
    if (key.toLowerCase().endsWith(WETH)) delete balances[key]
  })
  return balances
}

module.exports = {
  // hallmarks: [
  //   ['2022-03-15', "Reentrancy attack"]
  // ],
  methodology: methodologies.lendingMarket,
  xdai: {
    tvl: sdk.util.sumChainTvls([exportsV1.tvl, exportsV2.tvl,]),
    borrowed: borrowedV1,
    staking: staking(agaveStakingContract, agaveTokenAddress)
  }
}
