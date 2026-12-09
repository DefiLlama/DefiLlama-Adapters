const ADDRESSES = require('../helper/coreAssets.json')

// Spin (spin.trading) on Robinhood Chain: each Spinner NFT has its own ERC-6551 (Tokenbound) account,
// its agent's wallet. The holder deposits into that account and gives the Spin guard its trading key;
// the agent then trades the account's funds within the holder's limits. TVL is the assets in the
// accounts whose holder has given a Spin guard the key.
const SPINNERS = '0xcdbCe79E9a7C6815E7E2926F410A92ab666FDFB5'
const REGISTRY = '0x000000006551c19487814612e58FE06813775758' // ERC-6551 registry
const ACCOUNT_IMPLEMENTATION = '0x41C8f39463A868d3A88af00cd0fe7102F30E44eC' // Tokenbound AccountV3
// $SPIN is priced by its CoinGecko id, not by its Robinhood Chain address.
const SPIN = '0x4497957BacC03d67012DEc81b27FAECe952b1111'
const SPIN_COINGECKO_ID = 'spin-2'
const GUARDS = [
  '0xC82694a63cCf7b65d911d2Ad132159f8506d439b', // SpinBotGuard
  '0x70c16Ad7CEB4c16826e6679793Dec747100ae5f8', // SpinBotGuardV2
]

// The accounts whose holder has given a Spin guard the trading key.
async function liveAccounts(api) {
  const minted = Number(await api.call({ target: SPINNERS, abi: 'uint256:totalMinted' }))
  const ids = Array.from({ length: minted }, (_, i) => i + 1)

  const accounts = await api.multiCall({
    target: REGISTRY,
    abi: 'function account(address implementation, bytes32 salt, uint256 chainId, address tokenContract, uint256 tokenId) view returns (address)',
    calls: ids.map((id) => ({ params: [ACCOUNT_IMPLEMENTATION, '0x' + '0'.repeat(64), api.chainId, SPINNERS, id] })),
  })
  const holders = await api.multiCall({ target: SPINNERS, abi: 'function ownerOf(uint256 tokenId) view returns (address)', calls: ids, permitFailure: true })

  // An account not yet deployed has no code, so its permissions call fails: no key was given.
  const live = new Set()
  for (const guard of GUARDS) {
    const permitted = await api.multiCall({
      abi: 'function permissions(address owner, address caller) view returns (bool)',
      calls: accounts.map((account, i) => ({ target: account, params: [holders[i] ?? ADDRESSES.null, guard] })),
      permitFailure: true,
    })
    permitted.forEach((ok, i) => { if (ok && holders[i]) live.add(accounts[i]) })
  }
  return [...live]
}

async function tvl(api) {
  const owners = await liveAccounts(api)
  const tokens = [ADDRESSES.null, ...Object.values(ADDRESSES.robinhood)]
  return api.sumTokens({ owners, tokens })
}

// $SPIN is the protocol's own token: it is reported under staking, not TVL.
async function staking(api) {
  const owners = await liveAccounts(api)
  const spin = await api.multiCall({ target: SPIN, abi: 'erc20:balanceOf', calls: owners })
  spin.forEach((balance) => api.addCGToken(SPIN_COINGECKO_ID, Number(balance) / 1e18))
}

module.exports = {
  methodology: 'TVL is the ETH, WETH, USDG and listed tokens held by the agent wallets (ERC-6551 accounts of Spinner NFTs) whose holder has given a Spin guard the trading key. Funds in a Spinner wallet without that key, and funds an agent has moved to another venue, are not counted. Staking is the $SPIN (the protocol\'s own token) held by the same wallets.',
  start: '2026-10-31',
  robinhood: { tvl, staking },
}
