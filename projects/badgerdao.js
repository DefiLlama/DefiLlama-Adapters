const { getConfig } = require('./helper/cache')

// module.exports.hallmarks = [['2021-12-02', "Front-end attack"]]

const chains = ["ethereum", "bsc", "arbitrum", "polygon", "fantom"]

// On 2026-03-02 Sushi governance migrated all LP staked in MasterChef v1 out of the contract
// (tx 0x67932d14f93010f16d80e3440906a8f4b8c18144522c0d6e6f6360602a185191), the strategies of
// these setts hold no LP since then but balance() still returns their old MasterChef deposit
const SUSHI_MIGRATION_TS = 1772479283
const sushiMasterChefSetts = [
  '0x758A43EE2BFf8230eeb784879CdcFF4828F2544D', // wBTC/wETH
  '0x1862A18181346EBd9EdAf800804f89190DeF24a5', // wBTC/Badger
  '0x88128580ACdD9c04Ce47AFcE196875747bF2A9f6', // wBTC/Digg
  '0x8a8FFec8f4A0C8c9585Da95D9D97e8Cd6de273DE', // wBTC/ibBTC
].map(i => i.toLowerCase())

chains.forEach(chain => {
  let oChain = chain
  module.exports[chain] = {
    tvl: async (api) => {
      if (chain === 'bsc')
        return {}
      const data = await getConfig(`badgerdao/tvl/${chain}`, `https://api.badger.com/v2/vaults?chain=${oChain}&currency=usd`)
      let calls = data.map(i => i.vaultToken)
      if (api.timestamp > SUSHI_MIGRATION_TS)
        calls = calls.filter(i => !sushiMasterChefSetts.includes(i.toLowerCase()))
      return api.erc4626Sum({ calls, permitFailure: true, })
    }
  }
})