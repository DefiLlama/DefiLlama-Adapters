const { sumTokens } = require('../helper/chain/cosmos')

// https://p2p.chihuahua.wtf
const EXCHANGE = 'chihuahua1h9etpw4a3k0dtzktdzznk7rhnkxcg48datcns47fz42hpehfesvqu0jh8x'

async function tvl(api) {
  return sumTokens({ api, owner: EXCHANGE })
}

module.exports = {
  timetravel: false,
  methodology: 'Tokens held in escrow by the exchange contract for offers that are not filled, cancelled or returned.',
  chihuahua: { tvl },
}
