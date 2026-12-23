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
  const block = await api.getBlock()
  const tokensAndOwners = []
  for (const { target, fromBlock } of FACTORIES) {
    if (block < fromBlock) continue
    const logs = await getLogs2({ api, target, eventAbi: ACCOUNT_CREATED, fromBlock })
    const accounts = [...new Set(logs.map(({ account }) => account.toLowerCase()))]
    if (!accounts.length) continue
    const tokens = bonds ? [LOCKOUT] : [USDG, ...await api.call({ target, abi: 'address[]:listedAssets' })]
    for (const token of tokens) {
      if (!bonds && token.toLowerCase() === LOCKOUT.toLowerCase()) continue
      for (const account of accounts)
        tokensAndOwners.push([token, account])
    }
  }
  if (tokensAndOwners.length) await api.sumTokens({ tokensAndOwners })
}

const tvl = api => sumAccounts(api, false)
const staking = api => sumAccounts(api, true)

module.exports = {
  start: '2026-11-26',
  methodology: 'TVL counts USDG and equity tokens listed by each Robinhood Chain factory and held by its v1 or v2 accounts. Staking counts the $LOCKOUT balances held by those accounts, which hold session bonds.',
  robinhood: { tvl, staking },
}
