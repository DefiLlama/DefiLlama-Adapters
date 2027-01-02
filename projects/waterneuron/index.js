const { get } = require("../helper/http");

const url = 'https://tsbvt-pyaaa-aaaar-qafva-cai.raw.icp0.io/api/metadata';

async function tvl() {
  const metadata = await get(url)
  const neuron8yStake = metadata?.neuron_8y_stake_e8s
  if (!Number.isFinite(neuron8yStake) || neuron8yStake <= 0)
    throw new Error(`WaterNeuron metadata returned invalid neuron_8y_stake_e8s: ${neuron8yStake}`)
  const staked_icp = metadata.tracked_6m_stake + neuron8yStake
  return {
    "coingecko:internet-computer": staked_icp/ 1e8
  }
}

module.exports = {
  timetravel: false,
  methodology: 'Staked tokens are counted as TVL.',
  icp: {
    tvl,
  },
}
