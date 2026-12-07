const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokensExport } = require('../helper/unwrapLPs')

// Harbies game contract (upgradeable proxy) on Base. It holds all game USDC:
// owners' tax deposits, players' unwithdrawn credits, the free reward pool and the open round budget.
const GAME = '0x094B1eaAa27894c0a542dAE36c5eeD61599d4a67'

module.exports = {
  methodology: 'USDC held by the Harbies game contract on Base: owners\' prepaid tax deposits, players\' unwithdrawn credits and rewards, and the round reward pool.',
  start: '2026-10-29',
  base: {
    tvl: sumTokensExport({ owners: [GAME], tokens: [ADDRESSES.base.USDC] }),
  },
}
