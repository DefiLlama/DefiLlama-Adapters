const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokensExport } = require('../helper/unwrapLPs')

const COLLATERAL_VAULT = '0xB35813242b7FaD3e336b1C59E1b5380c4deF7d83'
const LENDING_POOL = '0xbACf76Af7C894E7418F38539FB9F46Ba9431585E'

async function borrowed(api) {
  const principal = await api.call({ target: LENDING_POOL, abi: 'uint256:getTotalLent' })
  api.add(ADDRESSES.base.USDC, principal)
}

module.exports = {
  methodology: 'TVL counts cbBTC held in the collateral vault and excludes company-funded USDC. Borrowed counts outstanding USDC principal.',
  base: {
    start: 1797239473,
    tvl: sumTokensExport({ owner: COLLATERAL_VAULT, tokens: [ADDRESSES.base.cbBTC] }),
    borrowed,
  },
}
