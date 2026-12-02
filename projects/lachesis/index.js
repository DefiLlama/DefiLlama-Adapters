const sdk = require('@defillama/sdk')

const LACHESIS = '0xAB08C0e71d21e61A13Af50b7ddf9d29971CAF6f3'
const NATIVE_TOKEN = '0x0000000000000000000000000000000000000000'

async function tvl(api) {
  const { output: nativeBalance } = await sdk.api.eth.getBalance({
    target: LACHESIS,
    chain: api.chain,
    block: api.block,
  })

  api.addToken(NATIVE_TOKEN, nativeBalance)
}

module.exports = {
  methodology: 'Counts native HYPE held by the Lachesis Lucky Six contract. Fees transferred to the fee recipient and funds held outside the contract are not counted.',
  timetravel: true,
  elysium: {
    tvl,
  },
}
