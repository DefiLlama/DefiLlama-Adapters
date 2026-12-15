const { sumTokensExport } = require('../helper/sumTokens')
const ADDRESSES = require('../helper/coreAssets.json')

// BounceBit Prime deposit gateway (same address on Ethereum and BSC)
const GATEWAY = '0x6f776d791612a22A70e206602cfF96185695C580'
// Ethereum deposit forward / custody hop used by the gateway
const FORWARD = '0xf0d96f8eda1603dff7d42d4a345567e1bb203316'

const ethTokens = [ADDRESSES.ethereum.USDT, ADDRESSES.ethereum.USDC]
const bscTokens = [ADDRESSES.bsc.USDT, ADDRESSES.bsc.USDC]

module.exports = {
  methodology:
    'TVL is the on-chain USDT/USDC balance of the BounceBit Prime gateway and its Ethereum deposit-forward address. The gateway `totalLocked` ledger is not used because closed positions remain in that figure after settlement.',
  ethereum: {
    tvl: sumTokensExport({
      owners: [GATEWAY, FORWARD],
      tokens: ethTokens,
    }),
  },
  bsc: {
    tvl: sumTokensExport({
      owners: [GATEWAY],
      tokens: bscTokens,
    }),
  },
}
