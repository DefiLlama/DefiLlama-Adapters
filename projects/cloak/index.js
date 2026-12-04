const { getLogs2 } = require('../helper/cache/getLogs')

// Cloak v2 on Elysium (chainId 99901): private launches and private trading on Gloam's shielded vault.
// Cloak runs two vaults of its own, on Gloam's vault code. Gloam's main vault (0x89d3...2164), where users' HYPE and
// USDC sit, is Gloam's and is counted on Gloam's page, so it is left out here.
const LAUNCH_VAULT = '0x849097aa6081aa9977ceaf30b6d1cd8467b01726' // CloakLaunchVault: tokens of settled Cloak launches
const ECOSYSTEM_VAULT = '0x5ab0ecc7cc6654cf1bfc7247cfeee1ab2887046d' // CloakEcosystemVault: vetted outside tokens
const FROM_BLOCK = 6038202 // both vaults were deployed in this block
const CLOAK = '0x5ded55d1b995088658fd9cd7c4df7d7005a8d877' // $CLOAK, Cloak's own token

const uniq = (list) => [...new Set(list.map(t => t.toLowerCase()))]

// the tokens each vault takes: launch tokens from LaunchAdmitted, listed tokens from TokenListed
async function vaultTokens(api) {
  const [admitted, listed] = await Promise.all([
    getLogs2({ api, target: LAUNCH_VAULT, eventAbi: 'event LaunchAdmitted(uint256 indexed launchIndex, address indexed token)', fromBlock: FROM_BLOCK, extraKey: 'launch-admitted' }),
    getLogs2({ api, target: ECOSYSTEM_VAULT, eventAbi: 'event TokenListed(address indexed token, address indexed launchpad, uint128 perDeposit, uint128 total)', fromBlock: FROM_BLOCK, extraKey: 'token-listed' }),
  ])
  return { launch: uniq(admitted.map(l => l.token)), ecosystem: uniq(listed.map(l => l.token)) }
}

async function tvl(api) {
  const { launch, ecosystem } = await vaultTokens(api)
  return api.sumTokens({
    tokensAndOwners: [
      ...launch.filter(t => t !== CLOAK).map(t => [t, LAUNCH_VAULT]),
      ...ecosystem.filter(t => t !== CLOAK).map(t => [t, ECOSYSTEM_VAULT]),
    ],
  })
}

async function staking(api) {
  return api.sumTokens({ owners: [LAUNCH_VAULT, ECOSYSTEM_VAULT], tokens: [CLOAK] })
}

module.exports = {
  methodology: 'TVL is the tokens held in Cloak\'s two shielded vaults on Elysium: the launch vault (tokens of settled Cloak launches, found from its LaunchAdmitted events) and the ecosystem vault (outside tokens Cloak lists, found from its TokenListed events). Users\' HYPE and USDC sit in Gloam\'s main vault, which Gloam runs and which is counted on Gloam\'s page, so it is not counted here. $CLOAK held in Cloak\'s vaults is the protocol\'s own token and is counted under staking. Liquidity in Cloak launch pools is held by Uniswap v4 and is not counted.',
  start: '2026-11-13',
  elysium: { tvl, staking },
}
