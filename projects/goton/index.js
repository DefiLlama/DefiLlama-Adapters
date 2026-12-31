// goton (https://goton.fun): token launchpad on Robinhood Chain, Arc and Elysium.
// TVL is the ETH held by Robinhood Chain bonding curves that have not graduated yet. A graduated
// curve's liquidity moves into a Uniswap v4 pool, and Arc and Elysium launches go straight into
// Uniswap v4 pools: that liquidity is Uniswap v4 TVL, so it is left out here.
const { sumTokens2, nullAddress } = require('../helper/unwrapLPs')

const FACTORY = '0xc705CD4A255c6e59446Ae649F8786d8E94b4bA64' // LaunchpadV2Factory, Robinhood Chain

const launchesAbi = 'function launches(address) view returns (address token, address curve, address creator, uint256 createdAt, bool graduated)'

async function tvl(api) {
  const tokens = await api.fetchList({ lengthAbi: 'uint256:getLaunchCount', itemAbi: 'function allLaunches(uint256) view returns (address)', target: FACTORY })
  const launches = await api.multiCall({ abi: launchesAbi, calls: tokens, target: FACTORY })
  const curves = launches.filter(i => !i.graduated).map(i => i.curve)
  return sumTokens2({ api, owners: curves, tokens: [nullAddress] })
}

module.exports = {
  methodology: 'ETH held by goton bonding curves on Robinhood Chain that have not graduated yet. Launches are enumerated from the LaunchpadV2Factory. Graduated tokens and every Arc and Elysium launch trade in Uniswap v4 pools, whose liquidity is counted as Uniswap v4 TVL and excluded here.',
  robinhood: { tvl },
}
