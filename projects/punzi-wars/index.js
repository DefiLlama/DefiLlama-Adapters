const ADDRESSES = require('../helper/coreAssets.json')


// Each market is its own bonding-curve token contract. Two factories on each chain created them:
// one for native-coin collateral and one for ERC-20 collateral. fromBlock is the block each factory was deployed in.
// Factory addresses (the same on every chain): github.com/PUNZIWARS/punzi, VERIFICATION.md
const config = {
  ethereum: { native: { factory: '0x4799cdcb8d9635aebfeccd691ce2fc0553bada55', fromBlock: 26483513 }, erc20: { factory: '0x2acf1148e206fb9608529ea9afa540eb75bada55', fromBlock: 26483516 } },
  optimism: { native: { factory: '0x4799cdcb8d9635aebfeccd691ce2fc0553bada55', fromBlock: 159952684 }, erc20: { factory: '0x2acf1148e206fb9608529ea9afa540eb75bada55', fromBlock: 159952696 } },
  flare: { native: { factory: '0x4799cdcb8d9635aebfeccd691ce2fc0553bada55', fromBlock: 75265368 }, erc20: { factory: '0x2acf1148e206fb9608529ea9afa540eb75bada55', fromBlock: 75265430 } },
  cronos: { native: { factory: '0x4799cdcb8d9635aebfeccd691ce2fc0553bada55', fromBlock: 107733760 }, erc20: { factory: '0x2acf1148e206fb9608529ea9afa540eb75bada55', fromBlock: 107733844 } },
  bsc: { native: { factory: '0x4799cdcb8d9635aebfeccd691ce2fc0553bada55', fromBlock: 135418197 }, erc20: { factory: '0x2acf1148e206fb9608529ea9afa540eb75bada55', fromBlock: 135418281 } },
  xdai: { native: { factory: '0x4799cdcb8d9635aebfeccd691ce2fc0553bada55', fromBlock: 49440723 }, erc20: { factory: '0x2acf1148e206fb9608529ea9afa540eb75bada55', fromBlock: 49440729 } },
  polygon: { native: { factory: '0x4799cdcb8d9635aebfeccd691ce2fc0553bada55', fromBlock: 97887945 }, erc20: { factory: '0x2acf1148e206fb9608529ea9afa540eb75bada55', fromBlock: 97888016 } },
  monad: { native: { factory: '0x4799cdcb8d9635aebfeccd691ce2fc0553bada55', fromBlock: 124943816 }, erc20: { factory: '0x2acf1148e206fb9608529ea9afa540eb75bada55', fromBlock: 124943944 } },
  sonic: { native: { factory: '0x4799cdcb8d9635aebfeccd691ce2fc0553bada55', fromBlock: 83052537 }, erc20: { factory: '0x2acf1148e206fb9608529ea9afa540eb75bada55', fromBlock: 83052546 } },
  hyperliquid: { native: { factory: '0x4799cdcb8d9635aebfeccd691ce2fc0553bada55', fromBlock: 52090691 }, erc20: { factory: '0x2acf1148e206fb9608529ea9afa540eb75bada55', fromBlock: 52090752 } },
  sei: { native: { factory: '0x4799cdcb8d9635aebfeccd691ce2fc0553bada55', fromBlock: 245067659 }, erc20: { factory: '0x2acf1148e206fb9608529ea9afa540eb75bada55', fromBlock: 245067708 } },
  ronin: { native: { factory: '0x4799cdcb8d9635aebfeccd691ce2fc0553bada55', fromBlock: 64018034 }, erc20: { factory: '0x2acf1148e206fb9608529ea9afa540eb75bada55', fromBlock: 64018047 } },
  mantle: { native: { factory: '0x4799cdcb8d9635aebfeccd691ce2fc0553bada55', fromBlock: 103686742 }, erc20: { factory: '0x2acf1148e206fb9608529ea9afa540eb75bada55', fromBlock: 103686766 } },
  klaytn: { native: { factory: '0x4799cdcb8d9635aebfeccd691ce2fc0553bada55', fromBlock: 233299158 }, erc20: { factory: '0x2acf1148e206fb9608529ea9afa540eb75bada55', fromBlock: 233299252 } },
  base: { native: { factory: '0x4799cdcb8d9635aebfeccd691ce2fc0553bada55', fromBlock: 61569535 }, erc20: { factory: '0x2acf1148e206fb9608529ea9afa540eb75bada55', fromBlock: 61569643 } },
  plasma: { native: { factory: '0x4799cdcb8d9635aebfeccd691ce2fc0553bada55', fromBlock: 38550920 }, erc20: { factory: '0x2acf1148e206fb9608529ea9afa540eb75bada55', fromBlock: 38550957 } },
  arbitrum: { native: { factory: '0x4799cdcb8d9635aebfeccd691ce2fc0553bada55', fromBlock: 527047684 }, erc20: { factory: '0x2acf1148e206fb9608529ea9afa540eb75bada55', fromBlock: 527047778 } },
  celo: { native: { factory: '0x4799cdcb8d9635aebfeccd691ce2fc0553bada55', fromBlock: 83603722 }, erc20: { factory: '0x2acf1148e206fb9608529ea9afa540eb75bada55', fromBlock: 83603743 } },
  avax: { native: { factory: '0x4799cdcb8d9635aebfeccd691ce2fc0553bada55', fromBlock: 101236632 }, erc20: { factory: '0x2acf1148e206fb9608529ea9afa540eb75bada55', fromBlock: 101236656 } },
  linea: { native: { factory: '0x4799cdcb8d9635aebfeccd691ce2fc0553bada55', fromBlock: 32696043 }, erc20: { factory: '0x2acf1148e206fb9608529ea9afa540eb75bada55', fromBlock: 32696049 } },
  berachain: { native: { factory: '0x4799cdcb8d9635aebfeccd691ce2fc0553bada55', fromBlock: 29244815 }, erc20: { factory: '0x2acf1148e206fb9608529ea9afa540eb75bada55', fromBlock: 29244826 } },
  plume_mainnet: { native: { factory: '0x4799cdcb8d9635aebfeccd691ce2fc0553bada55', fromBlock: 107832837 }, erc20: { factory: '0x2acf1148e206fb9608529ea9afa540eb75bada55', fromBlock: 107832903 } },
}

// A factory's markets at the block being read; none before the factory was deployed.
async function listMarkets(api, { factory, fromBlock }) {
  if ((await api.getBlock()) < fromBlock) return []
  return api.call({ target: factory, abi: 'address[]:allInstances' })
}

async function tvl(api) {
  const { native, erc20 } = config[api.chain]

  // Native-collateral markets hold the chain's native coin.
  const nativeMarkets = await listMarkets(api, native)
  if (nativeMarkets.length) await api.sumTokens({ owners: nativeMarkets, tokens: [ADDRESSES.null] })

  // ERC-20-collateral markets hold their collateral token.
  const erc20Markets = await listMarkets(api, erc20)
  if (erc20Markets.length) {
    const tokens = await api.multiCall({ abi: 'address:collateralToken', calls: erc20Markets })
    await api.sumTokens({ tokensAndOwners: tokens.map((token, i) => [token, erc20Markets[i]]) })
  }
}

module.exports = {
  methodology: 'Counts the collateral held by the PUNZI WARS bonding-curve token contracts: the native coin in each native-collateral contract and the collateral token in each ERC-20-collateral contract. The contracts are listed from the two factory contracts on each chain.',
  start: '2026-11-24',
}

Object.keys(config).forEach((chain) => {
  module.exports[chain] = { tvl }
})
