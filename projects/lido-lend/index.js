const { getLogs2 } = require('../helper/cache/getLogs')
const { morphoBlueFunctions } = require('../helper/abis/morpho.json')
const { sumTokens2 } = require('../helper/unwrapLPs')

// Lido Lend core (proxy), a Morpho Blue fork on Ethereum: https://docs.lido.fi/lend/deployed-contracts/
// All supplied loan assets and borrower collateral are held by the singleton core contract;
// LidoLendERC4626 vaults supply deposits directly into the core and hold no idle assets.
const LIDO_LEND = '0x026a770badc7126c7252Ef8d407E5b9C56147491'
const createMarketEvent = 'event CreateMarket(bytes32 indexed id, (address loanToken, address collateralToken, address oracle, address irm, uint256 lltv) marketParams)'

const getMarkets = (api) => getLogs2({
  api,
  target: LIDO_LEND,
  eventAbi: createMarketEvent,
  fromBlock: 26291294,
  onlyArgs: true,
})

async function tvl(api) {
  const logs = await getMarkets(api)
  const tokens = logs.flatMap(({ marketParams }) => [marketParams.loanToken, marketParams.collateralToken])
  return sumTokens2({ api, owner: LIDO_LEND, tokens })
}

async function borrowed(api) {
  const logs = await getMarkets(api)
  const data = await api.multiCall({
    target: LIDO_LEND,
    abi: morphoBlueFunctions.market,
    calls: logs.map(({ id }) => id),
  })
  logs.forEach(({ marketParams }, i) => {
    api.add(marketParams.loanToken, data[i].totalBorrowAssets)
  })
}

module.exports = {
  methodology: 'TVL counts collateral and unborrowed loan tokens held by the Lido Lend core contract (Morpho Blue fork on Ethereum). Borrowed reports outstanding loan debt across all markets.',
  start: '2026-11-30',
  ethereum: { tvl, borrowed },
}
