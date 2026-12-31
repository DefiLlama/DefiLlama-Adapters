const { getLogs2 } = require('../helper/cache/getLogs')

// Dividend token launches: a bonding curve first, then a Uniswap V2 pair
const DIVIDEND_FACTORIES = [
  { target: '0x7ad1301917e17e2a64b7a6c5b2d7d0f7f7c2f5a6', fromBlock: 67922967 }, // August 2026
  { target: '0xfbe0491af7fcfd346d3220fc6eb3d5ad11a59781', fromBlock: 79621724 }, // since 27 December 2026
]

const TOKEN_LAUNCHED = 'event TokenLaunched(address indexed token, address indexed creator, address curve, address pairToken, address distributor, uint256 configId, uint256 initialBuy, uint256 boughtTokens)'

async function tvl(api) {
  const launches = []
  for (const { target, fromBlock } of DIVIDEND_FACTORIES)
    launches.push(...await getLogs2({ api, target, fromBlock, eventAbi: TOKEN_LAUNCHED }))

  // A curve that sold out has moved everything it held into its Uniswap V2 pair, so its balance is zero
  return api.sumTokens({ tokensAndOwners: launches.map(({ pairToken, curve }) => [pairToken, curve]) })
}

module.exports = {
  start: '2026-08-14',
  methodology: "The pair tokens (OKB, stablecoins and tokenized stocks) held by the bonding curves of XLaunch dividend tokens. The launched tokens themselves are not counted, and neither is the liquidity of dividend tokens that left their curve for Uniswap V2.",
  xlayer: { tvl },
}
