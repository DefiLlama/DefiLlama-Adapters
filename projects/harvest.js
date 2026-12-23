const { getConfig } = require('./helper/cache')
const { sumTokens2 } = require('./helper/unwrapLPs')
const { staking } = require('./helper/staking')

// historical tvl on https://ethparser-api.herokuapp.com/api/transactions/history/alltvl?network=eth
const endpoint = "https://api.harvest.finance/vaults?key=41e90ced-d559-4433-b390-af424fdc76d6"
const chains = {
  ethereum: 'eth',
  arbitrum: 'arbitrum',
  base: 'base',
  polygon: 'matic',
  era: 'zksync'
}

// On 2026-03-02 Sushi governance migrated all LP staked in MasterChef v1 out of the contract
// (tx 0x67932d14f93010f16d80e3440906a8f4b8c18144522c0d6e6f6360602a185191), the strategies of
// these vaults hold no LP since then but underlyingBalanceWithInvestment() still returns their
// old MasterChef deposit
const SUSHI_MIGRATION_TS = 1772479283
const sushiMasterChefVaults = new Set([
  '0x29EC64560ab14d3166222Bf07c3F29c4916E0027', // SUSHI-ETH-DAI-HODL (pid 2)
  '0x5774260CcD87F4FfFc4456260857207fc8BCb89A', // SUSHI-ETH-USDC-HODL (pid 1)
  '0x4D4B6f8EFb685b774234Fd427201b3a9bF36ffc8', // SUSHI-ETH-USDT-HODL (pid 0)
  '0xB677bcA369f2523F62862F88d83471D892dD55B9', // SUSHI-ETH-WBTC-HODL (pid 21)
  '0x203E97aa6eB65A1A02d9E80083414058303f241E', // SUSHI-ETH-DAI (pid 2)
  '0x5C0A3F55AAC52AA320Ff5F280E77517cbAF85524', // SUSHI-ETH-WBTC (pid 21)
  '0x64035b583c8c694627A199243E863Bb33be60745', // SUSHI-ETH-USDT (pid 0)
  '0x5aDe382F38A09A1F8759D06fFE2067992ab5c78e', // SUSHI-SUSHI-ETH (pid 12)
  // these three deposit into the SUSHI-ETH-*-HODL vaults above
  '0x8e53031462E930827a8d482e7d80603B1f86e32d', // 1INCH-ETH-DAI
  '0xD162395C21357b126C5aFED6921BC8b13e48D690', // 1INCH-ETH-USDC
  '0x4bf633A09bd593f6fb047Db3B4C25ef5B9C5b99e', // 1INCH-ETH-USDT
].map(i => i.toLowerCase()))

const tvl = async (api) => {
  const response = await getConfig('harvest', endpoint)
  let rawVaults = Object.values(response[chains[api.chain]]).map(i => i.vaultAddress)
  if (api.chain === 'ethereum' && api.timestamp > SUSHI_MIGRATION_TS)
    rawVaults = rawVaults.filter(i => !sushiMasterChefVaults.has(i.toLowerCase()))
  const strategies = await api.multiCall({ abi: 'address:strategy', calls: rawVaults, permitFailure: true })

  const vaults = rawVaults.map((vault, i) => {
    const strategy = strategies[i]
    if (!strategy) return null
    return { vault, strategy }
  }).filter(Boolean)

  const tokensV = await api.multiCall({ abi: 'address:underlying', calls: vaults.map(({ vault }) => ({ target: vault })), permitFailure: true })
  const tokens = await api.multiCall({ abi: 'address:underlying', calls: vaults.map(({ strategy }) => ({ target: strategy })), permitFailure: true })
  const bals2 = await api.multiCall({ abi: 'uint256:underlyingBalanceWithInvestment', calls: vaults.map(({ vault }) => ({ target: vault })), permitFailure: true })

  tokens.forEach((token, i) => {
    if (!token) token = tokensV[i]
    if (token) api.add(token, bals2[i])
  })

  const apVaults = Object.values(response[chains[api.chain]]).filter(i => i.isIPORVault).map(i => i.vaultAddress)
  const apTokens = await api.multiCall({ abi: 'address:asset', calls: apVaults, permitFailure: true })
  const apBals = await api.multiCall({ abi: 'uint256:totalAssets', calls: apVaults, permitFailure: true })
  
  apTokens.forEach((token, i) => {
    if (token) api.add(token, apBals[i])
  })

  return sumTokens2({ api, resolveLP: true, owners: vaults.map(({ vault }) => vault), resolveUniV3: api.chain !== 'base' && api.chain !== 'era', permitFailure: true })
}

Object.keys(chains).forEach((chain) => {
  module.exports[chain] = {
    tvl,
    ...(chain === 'ethereum' && {
      staking: staking(
        '0x8f5adC58b32D4e5Ca02EAC0E293D35855999436C',
        '0xa0246c9032bc3a600820415ae600c6388619a14d'
      ),
    }),
  };
});