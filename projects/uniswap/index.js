const ADDRESSES = require('../helper/coreAssets.json')
const { uniV3Export } = require('../helper/uniswapV3')
const { cachedGraphQuery, getConfig } = require('../helper/cache')
const { sumTokens2 } = require('../helper/unwrapLPs')
const { post } = require('../helper/http')

const graphs = {
  ethereum: "5AXe97hGLfjgFAc6Xvg6uDpsD5hqpxrxcma9MoxG7j7h",
  optimism: "Cghf4LfVqPiFw6fp6Y5X5Ubc8UpmUhSfJL82zwiBFLaj",
  arbitrum: 'FbCGRftH4a3yZugY7TnbYgPJVEv2LvMT6oF1fxPe9aJM',
  polygon: "3hCPRGf4z88VC5rsBKU5AA9FBBq5nF3jbKJG7VZCbhjm",
  celo: "ESdrTJ3twMwWVoQ1hUE2u7PugEHX3QkenudD6aXCkDQ4",
  bsc: "F85MNzUGYqgSHSHRGgeVMNsdnW1KtZSVgFULumXRZTw2",
  // avax: "3Pwd3cqFKbqKAyaJfGUVmJJ7oYbFQLDa19iB27iMxebD",
  base: "43Hwfi3dJSoGpyas9VwNoDAv55yjgGrPpNSmbQZArzMG",
  xlayer: "2LM2nhSfVsKVNW1EF6AgJHMGBKU2zR9rZcE3zzkFkwW1"
}

const blacklists = {
  base: ['0xb17d69c91135516b0256c67e8bd32cd238b56161'],
  ethereum: ['0xa850478adaace4c08fc61de44d8cf3b64f359bec', '0x055284a4ca6532ecc219ac06b577d540c686669d', '0x8c0411f2ad5470a66cb2e9c64536cfb8dcd54d51', '0x277667eb3e34f134adf870be9550e9f323d0dc24', '0x4c83a7f819a5c37d64b4c5a2f8238ea082fa1f4e', '0x290a6a7460b308ee3f19023d2d00de604bcf5b42', '0x4b5ab61593a2401b1075b90c04cbcdd3f87ce011', '0x582d23c7ec6b59afd041a522ff64ff081e8c0d2d', '0x1f98431c8ad98523631ae4a59f267346ea31f984', '0xaf44e10ed87d90f28bff2d1fbef1f64b090f5ebb', '0xdfef6416ea3e6ce587ed42aa7cb2e586362cbbfa', '0x7e9c15c43f0d6c4a12e6bdff7c7d55d0f80e3e23', '0x1111111becab3c8866712ebf23fc4741010b8dce', '0x77777777b79f2fa437bf526169f98aa0c884c4b7', '0x630d98424efe0ea27fb1b3ab7741907dffeaad78'],
  arbitrum: ['0xd4d2f4110878a33ea5b97f0665e518253446161a', '0xB50721BCf8d664c30412Cfbc6cf7a15145234ad1', '0x1a6b3a62391eccaaa992ade44cd4afe6bec8cff1'],
  polygon: ['0x8d52c2d70a7c28a9daac2ff12ad9bfbf041cd318', '0x1f98431c8ad98523631ae4a59f267346ea31f984', '0xd5302a8ead77b85ea3326b45f4714e0b3432b233', '0xc951ab482ff11d8df636742e1f1c3fc8037427a9', '0xbF7970D56a150cD0b60BD08388A4A75a27777777'],
}

// the xlayer subgraph has no price for xStocks or xBTC, so their pools read $0 TVL there and the $100 filter drops them
const noTvlFilterChains = ['xlayer']

function v3TvlPaged(chain) {
  return async (api) => {
    const block = await api.getBlock()
    const tvlFilter = noTvlFilterChains.includes(chain) ? '' : 'totalValueLockedUSD_gt: 100'

    let graphQueryPaged = `
    query poolQuery($lastId: String, $block: Int) {
      pools(block: { number: $block } first:1000 where: {id_gt: $lastId ${tvlFilter}}   subgraphError: allow) {
        id
        token0 { id }
        token1 { id }
      }
    }
  `

    const pools = await cachedGraphQuery('uniswap-v3/' + api.chain, graphs[chain], graphQueryPaged, { variables: { block: block - 500 }, fetchById: true })
    const blacklistedTokens = blacklists[chain] || []

    const tokensAndOwners = pools.map(i => ([[i.token0.id, i.id], [i.token1.id, i.id]])).flat()
    return sumTokens2({ api, tokensAndOwners, blacklistedTokens, permitFailure: true })
  }
}

const uniV3Config = {
  // base: { factory: '0x33128a8fc17869897dce68ed026d694621f6fdfd', fromBlock: 1371680, blacklistedTokens: blacklists.base },
  celo: { factory: '0xAfE208a311B21f13EF87E33A90049fC17A7acDEc', fromBlock: 13916355, },
  // moonbeam: { factory: '0x28f1158795a3585caaa3cd6469cd65382b89bb70', fromBlock: 4313505 },
  era: { factory: '0x8FdA5a7a8dCA67BBcDd10F02Fa0649A937215422', fromBlock: 12637080 },
  boba: { factory: "0xFFCd7Aed9C627E82A765c3247d562239507f6f1B", fromBlock: 969351, },
  rsk: { factory: "0xAf37Ec98A00fD63689cF3060Bf3b6784e00CaD82", fromBlock: 5829207, },
  scroll: { factory: "0x70C62C8b8e801124A4Aa81ce07b637A3e83cb919", fromBlock: 1367, },
  blast: { factory: "0x792edade80af5fc680d96a2ed80a44247d2cf6fd", fromBlock: 400903, },
  linea: { factory: "0x31FAfd4889FA1269F7a13A66eE0fB458f27D72A9", fromBlock: 25247, },
  manta: { factory: "0x06D830e15081f65923674268121FF57Cc54e4e23", fromBlock: 1191705 },
  avax: { factory: "0x740b1c1de25031C31FF4fC9A62f554A55cdC1baD", fromBlock: 27832972 },
  taiko: { factory: "0x75FC67473A91335B5b8F8821277262a13B38c9b3", fromBlock: 961 },
  sei: { factory: "0x75FC67473A91335B5b8F8821277262a13B38c9b3", fromBlock: 79245151 },
  mantle: { factory: "0x0d922Fb1Bc191F64970ac40376643808b4B74Df9", fromBlock: 63795918 },
  // polygon_zkevm: { factory: "0xff83c3c800Fec21de45C5Ec30B69ddd5Ee60DFC2", fromBlock: 8466867 },
  xdai: { factory: "0xe32F7dD7e3f098D518ff19A22d5f028e076489B1", fromBlock: 27416614 },
  bob: { factory: "0xcb2436774C3e191c85056d248EF4260ce5f27A9D", fromBlock: 5188280 },
  lisk: { factory: "0x0d922Fb1Bc191F64970ac40376643808b4B74Df9", fromBlock: 577168 },
  wc: { factory: "0x7a5028BDa40e7B173C278C5342087826455ea25a", fromBlock: 1603366 },
  // corn: { factory: "0xcb2436774C3e191c85056d248EF4260ce5f27A9D", fromBlock: 10878 },
  telos: { factory: "0xcb2436774C3e191c85056d248EF4260ce5f27A9D", fromBlock: 386633562 },
  goat: { factory: "0xcb2436774C3e191c85056d248EF4260ce5f27A9D", fromBlock: 848385 },
  hemi: { factory: "0x346239972d1fa486FC4a521031BC81bFB7D6e8a4", fromBlock: 1293598 },
  sonic: { factory: "0xcb2436774C3e191c85056d248EF4260ce5f27A9D", fromBlock: 322744 },
  unichain: { factory: "0x1F98400000000000000000000000000000000003", fromBlock: 1 },
  lightlink_phoenix: { factory: "0xcb2436774C3e191c85056d248EF4260ce5f27A9D", fromBlock: 131405097 },
  xdc: { factory: "0xcb2436774C3e191c85056d248EF4260ce5f27A9D", fromBlock: 87230664, blacklistedTokens: [ADDRESSES.xdc.SRX] },
  lens: { factory: "0xe0704DB90bcAA1eAFc00E958FF815Ab7aa11Ef47", fromBlock: 1 },
  // etlk: { factory: "0xcb2436774C3e191c85056d248EF4260ce5f27A9D", fromBlock: 14584055 },
  // saga: { factory: "0x454050C4c9190390981Ac4b8d5AFcd7aC65eEffa", fromBlock: 18885 },
  rbn: { factory: "0x75FC67473A91335B5b8F8821277262a13B38c9b3", fromBlock: 2286057 },
  plasma: { factory: '0xcb2436774C3e191c85056d248EF4260ce5f27A9D', fromBlock: 430127, },
  monad: { factory: "0x204faca1764b154221e35c0d20abb3c525710498", fromBlock: 29255827, blacklistedTokens: ['0x760afe86e5de5fa0ee542fc7b7b713e1c5425701'] },
  tempo: { factory: '0x24a3d4757e330890a8b8978028c9e58e04611fd6', fromBlock: 6455886, useIndexerSql: true },
  '0g': { factory: '0xcb2436774C3e191c85056d248EF4260ce5f27A9D', fromBlock: 6673868 },
  megaeth: { factory: '0x3a5f0cd7d62452b7f899b2a5758bfa57be0de478', fromBlock: 7009646 },
  // 450k+ pools, nearly all 1% launchpad token/WETH: rewriting the PoolCreated log cache alone outlasts the run,
  // and reading both sides means ~900k balance calls and ~440k tokens to price, of which ~420 have a price
  // pools under 0.05 WETH / 100 USDG held ~1.3% of the chain's TVL when this was set, mostly unsold launch supply
  robinhood: {
    factory: '0x1f7d7550B1b028f7571E69A784071F0205FD2EfA', fromBlock: 8930, useIndexerSql: true, useLowValueCache: true,
    minQuoteBalances: { [ADDRESSES.robinhood.WETH]: 0.05e18, [ADDRESSES.robinhood.USDG]: 100e6 },
  },
  ink: { factory: '0x640887A9ba3A9C53Ed27D0F7e8246A4F933f3424', fromBlock: 284117 },
  arc: { factory: '0xf0db7b58379503491d857db50ac9ece64c653918', fromBlock: 1946500 },
  elysium: { factory: '0x1707327F626496A7b5b3872e7E4d2879Df7d7a9f', fromBlock: 256055 },
}

Object.keys(uniV3Config).forEach(chain => {
  uniV3Config[chain].permitFailure = true
})

module.exports = {
  methodology: `Counts the tokens locked on AMM pools, pulling the data from the 'ianlapham/uniswapv2' subgraph`,
  timetravel: false,
  isHeavyProtocol: true,
  hallmarks: [
    ['2020-05-04', "UNI V2 Launch"],
    ['2020-08-26', "SushiSwap launch"],
    ['2020-09-08', "SushiSwap migration"],
    ['2020-09-16', "LM starts"],
    ['2020-11-17', "LM ends"],
    ['2021-04-02', "FEI launch"],
    ['2021-05-04', "UNI V3 Launch"]
  ],
  ...uniV3Export(uniV3Config),
}

const chains = ['ethereum', 'arbitrum', 'optimism', 'polygon', 'bsc', 'base', 'xlayer']

chains.forEach(chain => {
  module.exports[chain] = {
    tvl: v3TvlPaged(chain)
  }
})

const okuGraphMap = {
  filecoin: 'https://omni.v2.icarus.tools/filecoin',
  rsk: 'https://omni.v2.icarus.tools/rootstock',
  nibiru: 'https://omni.v2.icarus.tools/nibiru', // nibiru: { factory: "0x346239972d1fa486FC4a521031BC81bFB7D6e8a4", fromBlock: 23658062 },
  saga: 'https://omni.v2.icarus.tools/saga',
  sei: 'https://omni.v2.icarus.tools/sei',
  etlk: 'https://omni.v2.icarus.tools/etherlink',
  // lightlink_phoenix: 'https://omni.v2.icarus.tools/lightlink',
}

Object.keys(okuGraphMap).forEach(chain => {
  module.exports[chain] = {
    tvl: async (api) => {
      const ownerTokens = await getConfig('oku-trade/' + chain, undefined, {
        fetcher: async () => {
          const { result: { pools } } = await post(okuGraphMap[chain], {
            "jsonrpc": "2.0",
            "method": "cush_topPools",
            "params": [
              {
                "result_size": 1000,
                "sort_by": "tx_count",
                "sort_order": false
              }
            ],
            "id": 0
          })
          const ownerTokens = pools.map(i => [[i.t0, i.t1], i.address])
          if (!ownerTokens.length) throw new Error('No pools found')
          if (ownerTokens.some(i => !i[0][0] || !i[0][1] || !i[1]))
            throw new Error('Invalid pools found')

          return ownerTokens
        }
      })
      try {
        await api.sumTokens({ ownerTokens, })
      } catch (e) {
        if (['saga'].includes(chain)) {
          console.error(`oku-trade ${chain} failed, returning empty TVL`, e)
          return {}
        }
        throw e
      }
    }
  }
})
