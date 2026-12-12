const sdk = require('@defillama/sdk')
const ADDRESSES = require('../helper/coreAssets.json')

const NATIVE_CURVE = '0x058533cD44b740171A559AaB07446846230088cc' // PLS-paired bonding curves
const QUOTE_CURVE = '0xb17405bd6A0293c971fE316e6ed334b2D400AB4d' // bonding curves paired with a core asset
const SALE_FACTORY = '0x4527D9e94642c74f0572119c961094271DbE2269' // token sales (presales)

async function tvl(api) {
  const sales = await api.fetchList({ lengthAbi: 'salesCount', itemAbi: 'sales', target: SALE_FACTORY })
  const owners = [NATIVE_CURVE, QUOTE_CURVE, ...sales]
  // native PLS has no price feed of its own, so it is counted as WPLS (1:1)
  const { output } = await sdk.api.eth.getBalances({ targets: owners, chain: api.chain, block: api.block })
  output.forEach(({ balance }) => api.add(ADDRESSES.pulse.WPLS, balance))
  return api.sumTokens({ owners, tokens: Object.values(ADDRESSES.pulse) })
}

module.exports = {
  methodology: 'TVL is the PLS and core assets (WPLS, PLSX, HEX, DAI, USDC, ...) paid into live Trench bonding curves and token sales and not yet migrated to a DEX. Launched tokens held by the curves are not counted.',
  pulse: { tvl },
}
