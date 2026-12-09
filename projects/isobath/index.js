// Isobath: depth-aware lending on Elysium (Kinetiq L2, chain ID 99901). https://useisobath.xyz
// Each market is an isolated contract that holds its lenders' idle USDC and its borrowers' collateral.
// Code: https://github.com/isobath09-stack/isobath (contracts/src/IsobathMarket.sol)
const { sumTokens2 } = require('../helper/unwrapLPs')

const USDC = '0xb47c4c8f73f009cc0c0d3f92b388d13e293f0b65'
const WHYPE = '0xba876237b0f021a6c6d852d6c26e107997cc5e81'
const KHYPE = '0x248888d396a546a69a188f3deb476964e581e9d0'
const KNTQ = '0xe45a355d9e9cad2ad85f2d03e3ee3102a036acf0'

const markets = [
  { market: '0x8117e48975edc3a2ca72dfc8b176bde4d7af8d12', collateral: WHYPE }, // HYPE market (v13, live)
  { market: '0x6e531436699F910492dd5fB7d490041B42DCc00A', collateral: KHYPE }, // kHYPE market
  { market: '0x0DE5E7a07D903D6DfE1eFb73E740117c06493Ba7', collateral: KNTQ }, // KNTQ market (live 9 Dec 2026)
  { market: '0x794e468D4685Cf97c87a6D28F8b3DE17ac11A525', collateral: WHYPE }, // HYPE market v12 (retired, still holds open positions)
]

async function tvl(api) {
  const tokensAndOwners = markets.flatMap(({ market, collateral }) => [[USDC, market], [collateral, market]])
  return sumTokens2({ api, tokensAndOwners })
}

async function borrowed(api) {
  // permitFailure: a market not yet deployed at a historical block counts as zero debt; the others still count
  const debts = await api.multiCall({ abi: 'uint256:totalDebt', calls: markets.map(m => m.market), permitFailure: true })
  api.add(USDC, debts.map(d => d ?? 0))
}

module.exports = {
  methodology: 'TVL is the idle USDC supplied by lenders plus the collateral (WHYPE, kHYPE, KNTQ) deposited by borrowers, held in each isolated Isobath market contract. Borrowed is the USDC currently lent out (totalDebt of each market).',
  elysium: { tvl, borrowed },
}
