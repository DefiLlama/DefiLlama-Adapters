const { sumTokens2 } = require('../helper/unwrapLPs')
const { covalentGetTokens } = require('../helper/token')

const CollateralManager = '0x2C03C7d7e2974C6599b6B108879109281ef3F818'
const KNOWN_COLLATERAL_TOKENS = [
  '0xe436820ba0C69702c1d3E601d421c0eF38262739', // Bridged USDC (USDC.e)
]

async function tvl(api) {
  let candidates = [...KNOWN_COLLATERAL_TOKENS]
  try {
    const discovered = await covalentGetTokens(CollateralManager, api, { onlyWhitelisted: true })
    candidates.push(...discovered)
  } catch (e) {
    api.log('risex: blockscout token discovery failed, falling back to known collateral tokens:', e?.message ?? e)
  }
  const unique = [...new Set(candidates.map(t => t.toLowerCase()))]
  const isCollateral = await api.multiCall({
    target: CollateralManager,
    abi: 'function getIsCollateralToken(address) view returns (bool)',
    calls: unique,
    permitFailure: true,
  })
  const tokens = unique.filter((_, i) => isCollateral[i])
  return sumTokens2({ api, owner: CollateralManager, tokens })
}

module.exports = {
  rise: { tvl },
  methodology:
    'TVL is the sum of ERC20 balances of all supported collateral tokens (discovered via RISE Blockscout and verified on-chain with CollateralManager.getIsCollateralToken) held by the RISEx CollateralManager contract on RISE Chain. RISE-USDC is bridged from Ethereum via LayerZero and remapped to Ethereum USDC for pricing (registered in projects/helper/tokenMapping.js) until RISE is indexed by coins.llama.fi.',
}
