const { getDenomBalance } = require('../helper/chain/cosmos')

// https://github.com/ChihuahuaChain/predict
const MARKETS = [
  'chihuahua1awemkjhemtguexmqpatmtw3qrwn5avzd48e453cykzh45gswzwpqzrwgv7', // BTC
  'chihuahua1uwl7y5u2jmc78xklg2pvpryjngqfgrx6tc97suuhqekcqwpcnfdqpng24z', // ETH
]
// The only coin the markets accept: Injective's native USDC, bridged through Osmosis.
const USDC = 'ibc/2CAD00F0570FC6068204B0F4DB49B5752ABEC73B8604693C528B0D9A4417A4D1'

async function tvl(api) {
  for (const owner of MARKETS) {
    const amount = await getDenomBalance({ denom: USDC, owner, chain: api.chain })
    api.addCGToken('usd-coin', amount / 1e6)
  }
}

module.exports = {
  timetravel: false,
  methodology: 'USDC held by the BTC and ETH market contracts: open bets and winnings not claimed yet.',
  chihuahua: { tvl },
}
