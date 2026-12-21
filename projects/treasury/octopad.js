const { treasuryExports, nullAddress } = require('../helper/treasury')

const OCTO = '0x367bfCdB81580D338da4460c2E4C8A67E388A722'
const WETH = '0x4200000000000000000000000000000000000006'

module.exports = treasuryExports({
  ink: {
    owners: [
      '0x5FF3C207A5c1514c9738Cfc8f31c2b60dc8C3591', // OctopadTreasury2: Octopad's fee revenue
      '0xf6B575Fa9562eA06B3D50133D1f1DF2E98941e9c', // OctopadTreasury (v1)
      '0x9351b741f7A3E7C8b2cFc3838D36F81501734516', // OctoStockDrop: tokenized stocks for OCTO holders
      '0xACd69c337D00446cAd3414E4D039683E96B0f162', // Octopad's airdrop vault (labelled on octopad.trade): treasury buys of OCTO for the airdrop
    ],
    tokens: [nullAddress, WETH],
    ownTokens: [OCTO],
  },
})
