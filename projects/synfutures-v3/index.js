const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokens2 } = require('../helper/unwrapLPs')
const { getLogs2, } = require('../helper/cache/getLogs')

const config = {
  blast: { gate: '0x6A372dBc1968f4a07cf2ce352f410962A972c257', fromBlock: 193856 },
  base: { gate: '0x208B443983D8BcC8578e9D86Db23FbA547071270', fromBlock: 16297319 },
}

// wcgUSD wraps the rebasing cgUSD vault (1 cgUSD = 1 USDC of pooled assets).
// Its market price is often missing, so value it on-chain as USDC.
const WCGUSD = '0x5ae84075f0e34946821a8015dab5299a00992721'
const CGUSD = '0xCa72827a3D211CfD8F6b00Ac98824872b72CAb49'

async function wcgUsdToUsdc(api) {
  const balance = api.getBalances()[`base:${WCGUSD}`]
  if (!balance) return
  const [cgUsdInWrapper, wcgUsdSupply, pooledAssets, cgUsdSupply] = await Promise.all([
    api.call({ target: CGUSD, abi: 'erc20:balanceOf', params: WCGUSD }),
    api.call({ target: WCGUSD, abi: 'erc20:totalSupply' }),
    api.call({ target: CGUSD, abi: 'uint256:getTotalPooledAssets' }),
    api.call({ target: CGUSD, abi: 'erc20:totalSupply' }),
  ])
  api.removeTokenBalance(WCGUSD)
  api.add(ADDRESSES.base.USDC, balance * (cgUsdInWrapper / wcgUsdSupply) * (pooledAssets / cgUsdSupply))
}

Object.keys(config).forEach(chain => {
  const { gate, fromBlock } = config[chain]
  module.exports[chain] = {
    tvl: async (api) => {
      // calculate the balance of all instruments
      const logs = await getLogs2({
        api,
        target: gate,
        fromBlock,
        eventAbi: 'event NewInstrument(bytes32 index, address instrument, address base, address quote, string symbol, uint total)',
      })
      const ownerTokens = logs.map(i => ([[i.quote], i.instrument]))
      const allTokens = logs.map(i => i.quote)
      ownerTokens.push([allTokens, gate])
      await sumTokens2({ api, ownerTokens })
      if (chain === 'base') await wcgUsdToUsdc(api)
      return api.getBalances()
    }
  }
})
