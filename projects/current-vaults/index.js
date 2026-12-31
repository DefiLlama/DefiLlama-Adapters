const { getObjectsByType, getDynamicFieldObjects } = require('../helper/chain/sui')

const WAD = 10n ** 18n
const MARKET_TYPE = '0xfe1d8929d13b00aaecd7642dec1c6d41cab82882a1b139efa46bf61dfd6380bf::market::Market'
const VAULT_MARKETS = {
  '::market_type::Market02': '0xdba34672e30cb065b1f93e3ab55318768fd6fef66c15942c9f7cb846e2f900e7::usdc::USDC',
  '::market_type::Market03': '0x0000000000000000000000000000000000000000000000000000000000000002::sui::SUI',
  '::market_type::Market04': '0xd30fb3f8914efdbeb7b8e85fae1d65dc584b44a1281f66737b92bb9f03a59d06::btc::BTC',
}

function coinTypeFromName(name) {
  return name.startsWith('0x') ? name : `0x${name}`
}

// depositors' claim on a reserve = cash + debt - protocol reserve
function totalDeposits({ cash, debt, cash_reserve }) {
  return BigInt(cash) + (BigInt(debt.fields.value) - BigInt(cash_reserve.fields.value)) / WAD
}

async function tvl(api) {
  const markets = await getObjectsByType(MARKET_TYPE)
  for (const market of markets) {
    const match = Object.entries(VAULT_MARKETS).find(([suffix]) => market.type.includes(suffix))
    if (!match) continue
    const [, asset] = match
    const tableId = market.fields.reserves.fields.table.fields.table.fields.id.id
    const objects = await getDynamicFieldObjects({ parent: tableId })
    for (const obj of objects) {
      const coinType = coinTypeFromName(obj.fields.name.fields.name)
      if (coinType !== asset) continue
      api.add(coinType, totalDeposits(obj.fields.value.fields))
    }
  }
}

module.exports = {
  timetravel: false,
  doublecounted: true,
  methodology: 'Counts total deposits (idle cash plus capital deployed by the vault manager, i.e. cash + debt - cash_reserve) in Current Vaults (Market02 USDC, Market03 SUI, and Market04 hBTC vaults on Sui). Marked doublecounted because deployed capital is supplied to Current MainMarket and external lending venues such as Fluid.',
  sui: { tvl },
}
