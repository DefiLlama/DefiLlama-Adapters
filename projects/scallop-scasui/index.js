const sui = require('../helper/chain/sui')

const SCA_SUI_POOL_ID = '0x259ea1d466d04323b806593fce4ec47c29f8e53d0a0802903e98c0f9829edf0f'

async function tvl() {
  const pool = await sui.getObject(SCA_SUI_POOL_ID)
  const suiAmount = pool.fields.storage.fields.total_sui_supply / 10 ** 9
  return {
    sui: suiAmount,
  }
}

module.exports = {
  doublecounted: true, // springsui-ecosystem
  timetravel: false,
  methodology: "Calculates the amount of SUI staked in the scaSUI liquid staking pool.",
  sui: {
    tvl,
  }
}
