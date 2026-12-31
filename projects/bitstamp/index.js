const sdk = require('@defillama/sdk')
const { cexExports } = require("../helper/cex")
const { mergeExports, getStakedEthTVL } = require("../helper/utils");
const { getConfig } = require('../helper/cache')
const { get } = require('../helper/http')

const cexExportsObject = {}

const config = {
  ripple: {
    owners: [
      "rnuDDzvYWTPqXTDVvwE9oLGLgxzV7Rpnpe",
      "rafKN5p8iQsRP13LZXXoV8SCw2b9ugvjy1",
      "rGNCoeUNqBzQnEiK2X7EYDzSpJ7PtKQSBb",
      "rEXmdJZRfjXN3XGVdz99dGSZpQyJqUeirE",
      "r3rVXDv8HDUBcrckfda9YsnBkX2E62WLyK",
      "rDsbeomae4FXwgQTJp9Rs64Qg9vDiTCdBv",
      "rp8Ygdyi2u7DZuMbchpFKBpsgSeg4LXDFQ",
      "r3KfqsuMjp85ddhNN2xNAAbmrNKUgFbcpk",
      "rG2bzZ2Q9JcpPeCyqXTQts6jHSYsX21G6a",
      "rnTdkgZXF9AsEV8crG8KtngiD4nDC8Dkc2",
      "rvYAfWj5gh67oV6fW32ZzP3Aw4Eubs59B",
      "rHHrmqpzuDSkpcRK2PFm7P5Mo5zf927ina",
    ],
  },
};

const chains = [
  'bitcoin', 'litecoin', 'ripple',
  'ethereum', 'avax', 'solana', 'sui', 'xdc', 'near', 'cardano',
  'optimism', 'stellar', 'hedera', 'hyperliquid', 'polygon', 'arbitrum',
  'bsc', 'injective', 'sonic', 'sei', 'flare', 'plasma', 'tezos', 'cosmos', 'monad',
  // 'algorand',
]

const NETWORK_ALIASES = {
  avax: 'avalanche-c-chain',
  xdc: 'xdc-network',
  optimism: 'op-mainnet',
  arbitrum: 'arbitrum-one',
  hyperliquid: 'hype',
  sei: 'seievm',
  plasma: 'xpl',
  tezos: 'xtz',
  cosmos: 'atom',
  monad: 'mon',
}

function cleanOwners(entry) {
  return [...new Set((entry?.owners ?? []).map(address => address.split('?')[0]))]
}

chains.forEach(chain => {
  cexExportsObject[chain] = {
    tvl: async (...args) => {
      const data = await getAllData()
      const tvlFunc = cexExports({ [chain]: data[chain] })[chain].tvl
      return tvlFunc(...args)
    }
  }
})

let _allData

function getAllData() {
  if (!_allData)
    _allData = _getAllData().then(normalizeData)

  return _allData

  function normalizeData(raw) {
    const mapped = {}
    Object.entries(raw).forEach(([network, entry]) => {
      mapped[network] = { owners: cleanOwners(entry) }
    })
    Object.entries(NETWORK_ALIASES).forEach(([chain, network]) => {
      if (mapped[network]) mapped[chain] = mapped[network]
    })
    mapped.ripple = {
      owners: [...new Set([
        ...config.ripple.owners,
        ...(mapped.xrpl?.owners ?? []),
      ])],
    }
    return mapped
  }

  function _getAllData() {
    return getConfig('bitstamp', undefined, {
      fetcher: async () => {
        let page = 1
        let emptyRetries = 0
        const walletChainMapping = {}
        // Bitstamp caps per_page at 100; larger values return HTTP 400
        const PER_PAGE = 100
        while (true) {
          sdk.log('fetching page', page)
          const data = await get(`https://www.bitstamp.net/api/v2/wallet_transparency/?perPage=${PER_PAGE}&page=${page}`, { timeout: 30000 })
          const allWallets = Object.values(data.wallets ?? {}).flat()
          // wallet list is appended to over time, so a page can transiently come
          // back empty mid-list; retry a few times before accepting it as the end
          if (!allWallets.length) {
            if (++emptyRetries < 3) {
              await new Promise(resolve => setTimeout(resolve, 3000))
              continue
            }
            break // several consecutive empty pages => no more wallets
          }
          emptyRetries = 0

          allWallets.forEach(({ address, network }) => {
            if (!walletChainMapping[network])
              walletChainMapping[network] = {}
            walletChainMapping[network][address.split('?')[0]] = true
          })

          page++
        }

        Object.entries(walletChainMapping).forEach(([chain, wallets]) => {
          walletChainMapping[chain] = { owners: Object.keys(wallets) }
        })

        Object.entries(NETWORK_ALIASES).forEach(([chain, network]) => {
          if (walletChainMapping[network]) walletChainMapping[chain] = walletChainMapping[network]
        })
        walletChainMapping.ripple = {
          owners: [...new Set([
            ...config.ripple.owners,
            ...(walletChainMapping.xrpl?.owners ?? []),
          ])],
        }
        return walletChainMapping
      }
    })
  }
}

const withdrawalAddresses = [
  '0x3262f13a39efaca789ae58390441c9ed76bc658a',
  '0xf666814c2ae92ca0e06667f80dac1eb8a97e48ae',
  '0x5c95a672e34b3252482ed9a215f2926d2887845d',
  '0x88a4df73aac310484c60c4c0ac4904cab938c20b',
]

module.exports = mergeExports([
  cexExportsObject,
  { ethereum: { tvl: getStakedEthTVL({ withdrawalAddresses: withdrawalAddresses, size: 200, sleepTime: 20_000, proxy: true }) } },
])

Object.defineProperty(module.exports, '_rawConfig', {
  value: Object.fromEntries(chains.map((chain) => [chain, { owners: async () => (await getAllData())[chain]?.owners ?? [] }])),
  enumerable: false,
})
