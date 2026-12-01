const { getLogs2 } = require("../helper/cache/getLogs")
const abi = require("../helper/abis/morpho.json")
const { sumTokens2 } = require("../helper/unwrapLPs")

// Kinlend deployed and operates its own Morpho Blue singleton on Elysium; no other curator uses it,
// so every token it holds belongs to Kinlend markets. Its balances are loan-asset cash
// (supplied minus borrowed) plus borrower collateral. Kinlend's MetaMorpho vaults supply into these
// same markets, so they are not added again.
const MORPHO = "0x8410eD2fCec62F4B314B15697F9c5e5524763A10"
const FROM_BLOCK = 13772683
const createMarket = "event CreateMarket(bytes32 indexed id, (address loanToken, address collateralToken, address oracle, address irm, uint256 lltv) marketParams)"

const getMarkets = (api) => getLogs2({ api, target: MORPHO, eventAbi: createMarket, fromBlock: FROM_BLOCK, onlyArgs: true, extraKey: 'kinlend-createMarket' })

async function tvl(api) {
  const logs = await getMarkets(api)
  const tokens = logs.flatMap((i) => [i.marketParams.loanToken, i.marketParams.collateralToken])
  return sumTokens2({ api, owner: MORPHO, tokens, permitFailure: true })
}

async function borrowed(api) {
  const logs = await getMarkets(api)
  const data = await api.multiCall({ target: MORPHO, abi: abi.morphoBlueFunctions.market, calls: logs.map((i) => i.id) })
  logs.forEach((l, i) => api.add(l.marketParams.loanToken, data[i].totalBorrowAssets))
}

module.exports = {
  methodology: "Counts tokens held by Kinlend's Morpho Blue deployment on Elysium: USDC supplied by lenders and vaults that has not been borrowed, plus collateral posted by borrowers. Outstanding USDC loans are reported under borrowed.",
  start: '2026-11-30',
  elysium: { tvl, borrowed },
}
