const { sumTokensExport } = require('../helper/unwrapLPs')
const ADDRESSES = require('../helper/coreAssets.json')

const VAULT = '0xf0A408c74D0ffF7def8E61f94Cf0d5869a57649b'

module.exports = {
  methodology: 'TVL is the USDT held in the Singularity Protocol vault contract on Ethereum.',
  ethereum: {
    tvl: sumTokensExport({ owner: VAULT, tokens: [ADDRESSES.ethereum.USDT] }),
  },
}
