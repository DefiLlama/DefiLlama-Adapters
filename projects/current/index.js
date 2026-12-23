const { getObject, getObjectsByType, getDynamicFieldObjects } = require('../helper/chain/sui')

const WAD = 10n ** 18n

// every lending market is a Market<MarketType> object of the protocol package (MainMarket, AltCoinMarket, EmberMarket,
// MatrixGoldMarket, EthenaMarket, Market01 = sUSN Market, ...), and only the AdminCap holder can register one
// (market_admin::register_market), so markets are discovered by type
const MARKET_TYPE = '0xfe1d8929d13b00aaecd7642dec1c6d41cab82882a1b139efa46bf61dfd6380bf::market::Market'

// Current USDC Vault: runs as a separate market of the lending contract. The vault manager draws the deposited USDC against a
// credit token (USDCEARN, no market value) and deploys it, so the market's USDC debt is deployed vault capital, not user borrows
const VAULT_MARKET_TYPE = '::market_type::Market02'
// the vault manager's deposit in our own MainMarket, already counted there
const VAULT_MAIN_MARKET_OBLIGATION = '0x870099c44fb4416fffa15ff9b82751c38a1b23b4ac3864c8327c7635e069ce8c'
const USDC = '0xdba34672e30cb065b1f93e3ab55318768fd6fef66c15942c9f7cb846e2f900e7::usdc::USDC'

function coinTypeFromName(name) {
  return name.startsWith('0x') ? name : `0x${name}`
}

let _reserveRowsPromise

async function getReserveRows() {
  if (!_reserveRowsPromise) _reserveRowsPromise = (async () => {
    const rows = []
    const markets = await getObjectsByType(MARKET_TYPE)
    if (!markets.length) throw new Error('current: no markets found')
    for (const market of markets) {
      const isVault = market.type.includes(VAULT_MARKET_TYPE)
      const isMainMarket = market.type.includes('::market_type::MainMarket')
      const tableId = market.fields.reserves.fields.table.fields.table.fields.id.id
      const objects = await getDynamicFieldObjects({ parent: tableId })
      for (const obj of objects) {
        rows.push({
          coinType: coinTypeFromName(obj.fields.name.fields.name),
          reserve: obj.fields.value.fields,
          isVault,
          isMainMarket,
        })
      }
    }
    return rows
  })().catch(e => { _reserveRowsPromise = undefined; throw e })
  return _reserveRowsPromise
}

// depositors' claim on a reserve = cash + debt - protocol reserve
function totalDeposits({ cash, debt, cash_reserve }) {
  return BigInt(cash) + (BigInt(debt.fields.value) - BigInt(cash_reserve.fields.value)) / WAD
}

// USDC the vault manager has supplied to MainMarket: cToken balance * cToken exchange rate
async function getVaultMainMarketDeposit(rows) {
  const obligation = await getObject(VAULT_MAIN_MARKET_OBLIGATION)
  const balances = await getDynamicFieldObjects({ parent: obligation.fields.ctokens.fields.balances.fields.id.id })
  const usdcBalance = balances.find(i => i.fields.name.fields.name.endsWith(`,${USDC.slice(2)}>`))
  if (!usdcBalance) return 0n
  const { reserve } = rows.find(i => i.isMainMarket && i.coinType === USDC)
  return BigInt(usdcBalance.fields.value) * totalDeposits(reserve) / BigInt(reserve.total_supply)
}

async function tvl(api) {
  const rows = await getReserveRows()
  for (const { coinType, reserve, isVault } of rows) {
    if (!isVault) api.add(coinType, reserve.cash)
    else if (coinType === USDC) api.add(coinType, totalDeposits(reserve) - await getVaultMainMarketDeposit(rows))
  }
}

async function borrowed(api) {
  for (const { coinType, reserve, isVault } of await getReserveRows()) {
    if (isVault) continue
    api.add(coinType, BigInt(reserve.debt.fields.value) / WAD)
  }
}

module.exports = {
  timetravel: false,
  methodology: 'TVL counts on-chain underlying liquidity: for each Sui market object (all Market<T> objects of the protocol package), we enumerate reserve entries in the market’s reserve table and sum Reserve.cash per asset. Borrowed counts total outstanding borrows per asset as Reserve.debt. For the Current USDC Vault (Market02), TVL counts total USDC deposits (idle cash plus capital deployed by the vault manager) minus the part supplied back to Current’s MainMarket, which is already counted there, and the deployed capital is not counted as borrowed.',
  sui: { tvl, borrowed },
}
