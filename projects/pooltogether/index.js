const sdk = require("@defillama/sdk");
const { cachedGraphQuery } = require('../helper/cache')
const abi = require('./abi.json')

const GRAPH_URLS = {
  ethereum: [
    sdk.graph.modifyEndpoint('DpnLpjCKyyQ8TZnD2V6VNyx4JR7bGrCfGaLbrrsn5r7s'),
    sdk.graph.modifyEndpoint('6SXRM2pyUiLKgNvXU6fiSF1E3dDDFGGAFiMurbZhZew8'),
    sdk.graph.modifyEndpoint('6fBV3gC2fjdPsKvnmhi2SNzp74RYZj3tS1AiWFGHapyX'),
    sdk.graph.modifyEndpoint('C12o8EA9X9EKjjDoxKGUiM9YniNT4RVCiV6jGuYWwwZX')
  ],
  celo: [sdk.graph.modifyEndpoint('7RqWfG27PACLZEvSMGtcK87qnV1DJCQfYjNdqwHDQdTe')],
  bsc: [sdk.graph.modifyEndpoint('9Qmsc7YBLy2sdbEAcGv8vkpaqdGm3YMYoqiWLCid64MN')]
}
const GRAPH_QUERY = `
  query GET_POOLS {
    prizePools { id }
  }
`
async function tvl(api) {
  const graphUrls = GRAPH_URLS[api.chain] ?? []
  const pools = new Set()
  if (api.chain === 'polygon') pools.add('0x887E17D791Dcb44BfdDa3023D26F7a04Ca9C7EF4'), pools.add('0xee06abe9e2af61cabcb13170e01266af2defa946')
  for (const endpoint of graphUrls) {
    // subgraphs on a chain have different pool lists, so each endpoint needs its own cache entry.
    // chains with a single subgraph keep the previous cache key so their cached pool list stays valid.
    const suffix = graphUrls.length > 1 ? endpoint.split('/').pop() : endpoint.split('pooltogether/')[1]
    const key = `pooltogether/${api.chain}/${suffix}`
    const { prizePools } = await cachedGraphQuery(key, endpoint, GRAPH_QUERY,)
    prizePools.forEach(i => pools.add(i.id))
  }
  const calls = [...pools]
  const tokens = await api.multiCall({  abi: 'address:token', calls})
  const bals = await api.multiCall({  abi: abi.accountedBalance, calls})
  api.addTokens(tokens, bals)
  return api.getBalances()
}

const chains = ['ethereum', 'polygon', 'bsc', 'celo']

module.exports = {
  doublecounted: true,
  hallmarks: [
    [1_634_320_800, 'V4 Launch'],
    [1_693_453_300, 'V5 Beta Launch'],
    [1_697_738_400, 'V5 Canary Launch'],
    [1_713_399_300, 'V5 Launch']
  ],
  methodology: `TVL is the total tokens deposited in PoolTogether`
}

chains.forEach(chain => {
  module.exports[chain] = { tvl }
})
