const ADDRESSES = require('../helper/coreAssets.json')

const CONFIG = {
  bsc: {
    lens: '0x6e56480f8d8e17a1c7148f43bc3762e59c3abe90',
    router: '0x4cb2140C29518db6203f661B9F6dD60B68BB7f0d',
    fromBlock: 112979179,
  },
  base: {
    lens: '0x62aff80b3d2afe0e497f1ef735a6fdc9c3ef1acf',
    router: '0x71C2Ed90CC288229Be59F26b8B3EEF3C07d7ab99',
    fromBlock: 42484737,
  },
  robinhood: {
    lens: '0xaba7c80918d8127c23be2bef649832050a0cf08a',
    router: '0x4f1ce663bF2E5e3b4A4ba88F6D1BF227e5597402',
    fromBlock: 10291229,
  },
}

const ETH_SWAP_IMPL = '0x054F0377e07d2F460151F935Dffc4D880017E63a'
const ETH_FROM_BLOCK = 24943093
const ETH_TOKENS = [
  ADDRESSES.ethereum.USDC,
  ADDRESSES.ethereum.USDT,
  ADDRESSES.ethereum.WETH,
  ADDRESSES.ethereum.WBTC,
  ADDRESSES.ethereum.cbBTC,
]

const abi = {
  listedTokens: 'function getListedTokens() view returns (address[])',
  quoteToken: 'function getQuoteToken() view returns (address)',
  swapImpl: 'address:swapImpl',
  wallet: 'address:wallet',
}

module.exports.methodology =
  'TVL is the value of all listed assets and quote tokens held in Kipseli reserve wallets.'

async function tvl(api) {
  const { lens, router, fromBlock } = CONFIG[api.chain]
  const block = await api.getBlock()
  if (block < fromBlock) return

  const listedTokens = await api.call({ target: lens, abi: abi.listedTokens })
  const quoteToken = await api.call({ target: lens, abi: abi.quoteToken })
  const impl = await api.call({ target: router, abi: abi.swapImpl })
  const reserve = await api.call({ target: impl, abi: abi.wallet })
  const tokens = [...new Set([...listedTokens, quoteToken].map((token) => token.toLowerCase()))]

  return api.sumTokens({ tokens, owner: reserve })
}

async function ethTvl(api) {
  const block = await api.getBlock()
  if (block < ETH_FROM_BLOCK) return

  const reserve = await api.call({ target: ETH_SWAP_IMPL, abi: abi.wallet })
  return api.sumTokens({ tokens: ETH_TOKENS, owner: reserve })
}

module.exports.ethereum = { tvl: ethTvl }
Object.keys(CONFIG).forEach((chain) => {
  module.exports[chain] = { tvl }
})
