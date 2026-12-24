const { sumTokens2 } = require('../helper/unwrapLPs')
const ADDRESSES = require('../helper/coreAssets.json')

const CollateralManager = '0x2C03C7d7e2974C6599b6B108879109281ef3F818'
const CollateralTokens = [ADDRESSES.rise.USDC]

async function tvl(api) {
  return sumTokens2({ api, owner: CollateralManager, tokens: CollateralTokens })
}

module.exports = {
  rise: { tvl },
  methodology:
    'TVL is the sum of ERC20 balances of the supported collateral tokens held by the RISEx CollateralManager contract on RISE Chain. The contract implementation upgraded on 2026-12-24 no longer exposes getSupportedCollateralTokens(), and RISE bridged USDC (0xe436820ba0C69702c1d3E601d421c0eF38262739) is its only collateral token, so the token list is static.',
}
