const ADDRESSES = require('../helper/coreAssets.json')
const { treasuryExports } = require("../helper/treasury");

// Qwoop treasury, fixed in the QwoopBuyback and QwoopOrders apps (https://github.com/qwoopfun/qwoop/blob/main/contracts/deploy/deployments/mainnet.json)
const treasury = "RIVA7IW4GABEUIL67JV6HUOZGE72GGUJVNBVFQ2DXRKDLFVLXFZ5ZA5TYQ";
const QWOOP = '3802719869'

module.exports = treasuryExports({
  algorand: {
    tokens: [ADDRESSES.algorand.ALGO], // ALGO here is 1 instead of 0
    owners: [treasury],
    ownTokens: [QWOOP],
  },
})
