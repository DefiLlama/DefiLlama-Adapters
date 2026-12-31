const { getAppGlobalState } = require('../helper/chain/algorand')

// Tinyman liquid staking app: https://github.com/tinymanorg/tinyman-consensus-staking
const TALGO_APP_ID = 2537013674

async function tvl() {
  const state = await getAppGlobalState(TALGO_APP_ID)
  return { algorand: state.algo_balance / 1e6 }
}

module.exports = {
  timetravel: false,
  methodology: 'ALGO staked through Tinyman liquid staking (tALGO), read from the staking app state.',
  algorand: { tvl },
}
