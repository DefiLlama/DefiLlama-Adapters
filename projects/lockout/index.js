const ADDRESSES = require('../helper/coreAssets.json')
const { getLogs2 } = require('../helper/cache/getLogs')

const FACTORY = '0xeAD444A07f59C89Fb4454F28854245D5D8E1f456'
const START_BLOCK = 123592326
const USDG = ADDRESSES.robinhood.USDG
const LOCKOUT = '0xD9902f39FDAB33fc237156F2e5e48D2799Fa7fEA'
const ACCOUNT_CREATED = 'event AccountCreated(address indexed owner, address indexed account, address agent)'

async function getOwners(api) {
  if (await api.getBlock() < START_BLOCK) return []
  const accounts = await getLogs2({ api, target: FACTORY, eventAbi: ACCOUNT_CREATED, fromBlock: START_BLOCK })
  return [...new Set(accounts.map(({ account }) => account.toLowerCase()))]
}

async function tvl(api) {
  const owners = await getOwners(api)
  if (!owners.length) return
  const stocks = await api.call({ target: FACTORY, abi: 'address[]:listedAssets' })
  const tokens = [...new Set([USDG, ...stocks].map((token) => token.toLowerCase()))]
    .filter((token) => token !== LOCKOUT.toLowerCase())
  await api.sumTokens({ owners, tokens })
}

async function staking(api) {
  const owners = await getOwners(api)
  if (owners.length) await api.sumTokens({ owners, tokens: [LOCKOUT] })
}

module.exports = {
  start: '2026-11-26',
  methodology: 'TVL counts USDG and listed equity tokens held by LockoutAccount clones on Robinhood Chain. Staking counts the $LOCKOUT balances held by those accounts, which hold session bonds.',
  robinhood: { tvl, staking },
}
