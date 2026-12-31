const ADDRESSES = require('../helper/coreAssets.json')
const { getLogs } = require('../helper/cache/getLogs')
const { getUniqueAddresses } = require('../helper/utils')

const config = {
  ethereum: { factory: '0xc67cb09d08521cD1dE6BAAC46824261eb1dB8800', fromBlock: 16828337, },
  arbitrum: { factory: '0xf878a060D4d51704B14e8f68B51185bF5DbFE3A1', fromBlock: 69857947, },
  optimism: { factory: '0x45c158E0ee76c76E525BaB941991268249e95331', fromBlock: 80641123, },
}

const legacyStablecoinPool = '0xb0fa2beee3cf36a7ac7e99b885b48538ab364853'
const legacyStablecoinPoolEnd = Date.parse('2021-04-12T12:00:00Z') / 1000
const legacyStablecoinTokens = [
  ADDRESSES.ethereum.DAI,
  ADDRESSES.ethereum.USDC,
  ADDRESSES.ethereum.sUSD,
]

async function addLegacyStablecoinPool(api) {
  if (api.timestamp && api.timestamp < legacyStablecoinPoolEnd) {
    const balances = await api.multiCall({
      abi: 'erc20:balanceOf',
      calls: legacyStablecoinTokens.map(token => ({ target: token, params: [legacyStablecoinPool] })),
    })
    api.addTokens(legacyStablecoinTokens, balances)
  }
}

module.exports = {
};

Object.keys(config).forEach(chain => {
  const { factory, fromBlock, } = config[chain]
  module.exports[chain] = {
    tvl: async (api) => {
      if (chain === 'ethereum') await addLegacyStablecoinPool(api)
      const logs = api.block && api.block < fromBlock ? [] : await getLogs({
        api,
        target: factory,
        topics: ['0x4f2ce4e40f623ca765fc0167a25cb7842ceaafb8d82d3dec26ca0d0e0d2d4896'],
        eventAbi: 'event PoolCreated(address indexed controller, address provider)',
        onlyArgs: true,
        fromBlock,
      })
      const providers = getUniqueAddresses(logs.map(i => i.provider))
      const tokens = await api.multiCall({  abi: 'address:underlying', calls: providers}) 
      const balances = await api.multiCall({  abi: 'uint256:underlyingBalance', calls: providers}) 
      api.addTokens(tokens, balances)
      return api.getBalances()
    }
  }
})
