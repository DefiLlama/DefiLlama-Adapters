const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokensExport } = require('../helper/unwrapLPs')
const { staking } = require('../helper/staking')

const DECAY_VAULT = '0x8ba1ab5c86aa160d24e2bd9400a001c6b6700903'
const DECAY_TOKEN = '0xe0dd37c58bcc44ea9d61ce4428de8caec06615ba'

module.exports = {
  methodology:
    'TVL is the USDC held by the DecayVault contract on Elysium across loading, running, and unclaimed settled weekly 3x path-decay epochs. Staking is the $DECAY locked in DecayVault for SLOT-30 priority-fill registrations and permissionless market creation bonds.',
  start: '2026-12-03',
  elysium: {
    tvl: sumTokensExport({ owner: DECAY_VAULT, tokens: [ADDRESSES.elysium.USDC] }),
    staking: staking(DECAY_VAULT, DECAY_TOKEN),
  },
}
