const { sumTokens2 } = require('../helper/unwrapLPs')

const TRENCH_FARM = '0xB481ada00B58A30c03284B0e2126a8cC2dE124cf' // shared farm, one pid per farm
const CHEF_FACTORY = '0x33c37F415087f4F8B3701e25887CbeD36d2C02cD' // each farm is its own MasterChef

const abi = {
  multicallPools: 'function multicallPools() view returns ((address stakeToken, address rewardToken, uint256 totalReward, uint256 totalStaked, uint256 startTime, uint256 endTime, uint256 lastRewardTime, uint256 accTokenPerShare, uint256 depositFee, uint256 withdrawFee, address creator, uint256 rewardPerSecond)[])',
  chefPoolInfo: 'function poolInfo(uint256) view returns (address lpToken, uint256 allocPoint, uint256 lastRewardTime, uint256 accRewardPerShare, uint256 totalStaked, uint256 depositFeeBps, uint256 withdrawFeeBps)',
}

// staked amounts come from each pool's totalStaked, so reward balances held by the same contract are never counted
async function tvl(api) {
  const pools = await api.call({ target: TRENCH_FARM, abi: abi.multicallPools })
  pools.forEach((p) => api.add(p.stakeToken, p.totalStaked))

  const chefs = await api.call({ target: CHEF_FACTORY, abi: 'address[]:getAllFarms' })
  const lengths = await api.multiCall({ abi: 'uint256:poolLength', calls: chefs })
  const calls = chefs.flatMap((target, i) => Array.from({ length: Number(lengths[i]) }, (_, pid) => ({ target, params: [pid] })))
  const infos = await api.multiCall({ abi: abi.chefPoolInfo, calls })
  infos.forEach((p) => api.add(p.lpToken, p.totalStaked))

  return sumTokens2({ api, resolveLP: true })
}

module.exports = {
  doublecounted: true,
  methodology: 'TVL is the tokens and LP tokens (unwrapped) staked in Trench Farms and in every MasterChef farm created by the Trench farm factory.',
  pulse: { tvl },
}
