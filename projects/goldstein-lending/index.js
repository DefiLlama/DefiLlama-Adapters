const ADDRESSES = require('../helper/coreAssets.json')

const USDG = ADDRESSES.robinhood.USDG

// gUSDG: the USDG savings vault (ERC-4626). It keeps idle USDG and lends the rest through its places
// (placesList()); a lending place supplies USDG to a Morpho-style market (MORPHO(), MARKET_ID()).
const GUSDG = { vault: '0xAbBFf2B5c3Cb95Ab725feaeaA37e8b68A6d67534', fromBlock: 130077540 }
const MARKET_ABI = 'function market(bytes32) view returns (uint128 totalSupplyAssets, uint128 totalSupplyShares, uint128 totalBorrowAssets, uint128 totalBorrowShares, uint128 lastUpdate, uint128 fee)'

// gUSDG's lending markets, once each, with the place's loan token checked to be USDG
async function gusdgMarkets(api) {
  const places = await api.call({ abi: 'address[]:placesList', target: GUSDG.vault })
  const ids = await api.multiCall({ abi: 'bytes32:MARKET_ID', calls: places, permitFailure: true })
  const cores = await api.multiCall({ abi: 'address:MORPHO', calls: places, permitFailure: true })
  const assets = await api.multiCall({ abi: 'address:ASSET', calls: places, permitFailure: true })
  const seen = new Set()
  const out = []
  places.forEach((_, i) => {
    if (!ids[i] || !cores[i]) return // not a lending place
    if (!assets[i] || assets[i].toLowerCase() !== USDG.toLowerCase()) throw new Error(`gUSDG place ${places[i]} does not lend USDG`)
    const key = `${cores[i].toLowerCase()}-${ids[i]}`
    if (seen.has(key)) return
    seen.add(key)
    out.push({ core: cores[i], id: ids[i] })
  })
  const totals = await api.multiCall({ abi: MARKET_ABI, calls: out.map(m => ({ target: m.core, params: [m.id] })) })
  return { places, totals }
}

// gUSDG: its idle USDG (on the vault and any place), plus each lending market's cash (supplied minus borrowed).
// That cash covers gUSDG's own supply and anyone else lending USDG into the same market. The borrowed part is left out:
// the 3x funds' engines borrowed it and bought gHOOD or gAIX shares with it, so it is already in those funds' books
// (projects/goldstein).
async function tvl(api) {
  if (GUSDG.fromBlock >= await api.getBlock()) return
  const { places, totals } = await gusdgMarkets(api)
  await api.sumTokens({ owners: [GUSDG.vault, ...places], tokens: [USDG] })
  totals.forEach(m => {
    const cash = BigInt(m.totalSupplyAssets) - BigInt(m.totalBorrowAssets)
    if (cash > 0n) api.add(USDG, cash.toString())
  })
}

module.exports = {
  methodology: 'TVL is the idle USDG held by the gUSDG ERC-4626 savings vault and its lending places, plus the available cash (supplied minus borrowed) in each Morpho-style lending market it supplies. Borrowed USDG is excluded because it is borrowed by the engines of Goldstein\'s 3x funds (gHOOD3x, gAI3x) to buy gHOOD and gAIX shares, which are already counted in the main Goldstein adapter.',
  robinhood: { tvl },
}
