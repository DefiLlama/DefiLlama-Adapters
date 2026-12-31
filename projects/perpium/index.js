const { getLogs2 } = require('../helper/cache/getLogs')
const { sumTokens2 } = require('../helper/unwrapLPs')

// Perpium (https://perpium.xyz): coins launched on Elysium whose trading fees back a perp position on Hyperliquid (the
// coin's "engine"), plus staking farms for those coins and for any other Elysium coin.
const PERP = '0x231e303Fc99f8Ff35fb089c707981e3767d4E6B7'

const FARM_FACTORY = '0x9583fcA867831e0FC7b867eFdff92bA273f4142B' // farms of Perpium coins
const FARM_FACTORY_BLOCK = 7973283
const OPEN_FARM_FACTORY = '0xca52F8FFdc9EA7A1B8c5490f79e9B6c21744ad41' // permissionless farms, any stake token

async function getFarms(api) {
  const logs = await getLogs2({
    api, target: FARM_FACTORY, fromBlock: FARM_FACTORY_BLOCK,
    eventAbi: 'event FarmCreated(address indexed community, address indexed farm, address indexed owner)',
  })
  const openFarms = await api.fetchList({ target: OPEN_FARM_FACTORY, lengthAbi: 'uint256:farmCount', itemAbi: 'function farmAt(uint256) view returns (address)' })
  return [...logs.map((i) => i.farm), ...openFarms]
}

async function tvl(api) {
  // Staked coins and rewards held by the farms. PERP is Perpium's own token: its stake is counted under staking.
  const farms = await getFarms(api)
  const stakeTokens = await api.multiCall({ abi: 'address:stakeToken', calls: farms })
  const rewardTokens = await api.fetchList({ targets: farms, lengthAbi: 'uint256:rewardCount', itemAbi: 'function rewardTokens(uint256) view returns (address)', groupedByInput: true })
  const ownerTokens = farms.map((farm, i) => [[stakeTokens[i], ...rewardTokens[i]], farm])
  return sumTokens2({ api, ownerTokens, blacklistedTokens: [PERP] })
}

async function staking(api) {
  const farms = await getFarms(api)
  const stakeTokens = await api.multiCall({ abi: 'address:stakeToken', calls: farms })
  const amounts = await api.multiCall({ abi: 'uint256:totalStaked', calls: farms })
  stakeTokens.forEach((token, i) => { if (token.toLowerCase() === PERP.toLowerCase()) api.add(token, amounts[i]) })
}

module.exports = {
  methodology: "TVL is the coins and rewards held by Perpium's staking farms, except PERP. Staking is the PERP staked in those farms. The fee-funded perp positions are protocol-owned and counted under treasury. The coins' liquidity pools belong to the launchpads they launched on and are not counted.",
  elysium: { tvl, staking },
}
