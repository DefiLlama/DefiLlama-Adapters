const ADDRESSES = require('./coreAssets.json')
const { getLogs } = require('./cache/getLogs')

// OP Mainnet and Unichain moved their ETH into one shared ETHLockbox on 2026-12-14 (tx 0x0f4b5bd12e826fa05ac24c967ccfce721fb1a0baf9717a2b4ae6e236047c77d2).
// The contract keeps no balance per chain, so each chain's share is rebuilt from its events.
const SHARED_LOCKBOX = '0x28CaC9a54B762422239Bac2698ce7aFc72280624'
const FROM_BLOCK = 26629193 // the migration block, the lockbox was created and filled there

// ETH migrated from the chain's old lockbox, plus deposits through its portal, minus withdrawals through its portal
async function addSharedLockboxShare(api, { portal, oldLockbox }) {
  if (await api.getBlock() < FROM_BLOCK) return
  const logs = (eventAbi, extraKey) => getLogs({ api, target: SHARED_LOCKBOX, eventAbi, extraKey, fromBlock: FROM_BLOCK, onlyArgs: true })
  const received = await logs('event LiquidityReceived(address indexed lockbox, uint256 amount)', 'received')
  const locked = await logs('event ETHLocked(address indexed portal, uint256 amount)', 'locked')
  const unlocked = await logs('event ETHUnlocked(address indexed portal, uint256 amount)', 'unlocked')
  const same = (a, b) => a.toLowerCase() === b.toLowerCase()
  const total = events => events.reduce((sum, e) => sum + BigInt(e.amount), 0n)
  const migrated = total(received.filter(e => same(e.lockbox, oldLockbox)))
  const deposited = total(locked.filter(e => same(e.portal, portal)))
  const withdrawn = total(unlocked.filter(e => same(e.portal, portal)))
  const share = migrated + deposited - withdrawn
  if (share > 0n) api.add(ADDRESSES.null, share.toString())
}

module.exports = { addSharedLockboxShare }
