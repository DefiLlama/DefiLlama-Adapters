const ADDRESSES = require('../helper/coreAssets.json')
const { getLogs2 } = require('../helper/cache/getLogs')

const FACTORIES = [
  { target: '0xeAD444A07f59C89Fb4454F28854245D5D8E1f456', fromBlock: 123592326 },
  { target: '0x0d0Ec8F1FcE3b6c24dF96EaE6e321d170be90Ca2', fromBlock: 138319420 },
]
const USDG = ADDRESSES.robinhood.USDG
const LOCKOUT = '0xD9902f39FDAB33fc237156F2e5e48D2799Fa7fEA'
const ACCOUNT_CREATED = 'event AccountCreated(address indexed owner, address indexed account, address agent)'

async function sumAccounts(api, bonds) {
  const toBlock = await api.getBlock()
  const calls = new Map()
  for (const { target, fromBlock } of FACTORIES) {
    if (toBlock < fromBlock) continue
    // The helper's outer cache excludes the upper bound. Include creations in the snapshot block.
    const logs = await getLogs2({ api, target, eventAbi: ACCOUNT_CREATED, fromBlock, toBlock, skipCache: true })
    const accounts = new Set(logs.map(({ account }) => account.toLowerCase()))
    if (!accounts.size) continue
    const tokens = bonds ? [LOCKOUT] : [USDG, ...await api.call({ target, abi: 'address[]:listedAssets' })]
    for (const token of tokens) {
      const address = token.toLowerCase()
      if (!bonds && address === LOCKOUT.toLowerCase()) continue
      for (const account of accounts)
        calls.set(address + ':' + account, { target: bonds ? LOCKOUT : address, params: [account] })
    }
  }

  if (!calls.size) return
  const pairs = [...calls.values()]
  const balances = await api.multiCall({ abi: 'erc20:balanceOf', calls: pairs, permitFailure: false })
  if (balances.length !== pairs.length || balances.some(balance => balance == null))
    throw new Error('Missing account balance')
  balances.forEach((balance, i) => api.add(pairs[i].target, balance))
}

const tvl = api => sumAccounts(api, false)
const staking = api => sumAccounts(api, true)

module.exports = {
  start: '2026-11-26',
  methodology: 'TVL counts USDG and equity tokens listed by each Robinhood Chain factory and held by its v1 or v2 accounts. Staking counts the $LOCKOUT balances held by those accounts, which hold session bonds.',
  robinhood: { tvl, staking },
}
