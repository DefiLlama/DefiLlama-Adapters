const { sumTokens2 } = require('../helper/unwrapLPs')
const { addSharedLockboxShare } = require('../helper/opStackSharedLockbox')

const PORTAL = '0x0bd48f6B86a26D3a217d0Fa6FfE2B491B956A7a2'
const OLD_LOCKBOX = '0x08bA0023eD60C7Bd040716dD13C45fA0062df5C5' // ETHLockbox (OP Stack Upgrade 16), emptied into the shared lockbox on 2026-12-14

module.exports = {
  methodology: "Counts assets escrowed on Ethereum for Unichain's canonical bridge. Since 2026-12-14 its ETH sits in an ETHLockbox shared with OP Mainnet, so Unichain's share is rebuilt from the lockbox events: ETH migrated from its old lockbox, plus deposits, minus withdrawals through its portal.",
  ethereum: {
    tvl: async (api) => {
      await addSharedLockboxShare(api, { portal: PORTAL, oldLockbox: OLD_LOCKBOX })
      return sumTokens2({ api, owners: ['0x81014F44b0a345033bB2b3B21C7a1A308B35fEeA' /* L1StandardBridge */, PORTAL, OLD_LOCKBOX], fetchCoValentTokens: true })
    },
  },
}
