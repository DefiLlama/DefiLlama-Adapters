const { getObjectsByType, getDynamicFieldObjects } = require('../helper/chain/sui')

const WAD = 10n ** 18n

// every lending market is a Market<MarketType> object of the protocol package (MainMarket, AltCoinMarket, EmberMarket,
// MatrixGoldMarket, EthenaMarket, Market01 = sUSN Market, ...), and only the AdminCap holder can register one
// (market_admin::register_market), so markets are discovered by type
const MARKET_TYPE = '0xfe1d8929d13b00aaecd7642dec1c6d41cab82882a1b139efa46bf61dfd6380bf::market::Market'

// Current Vaults (Market02 = USDC, Market03 = SUI, Market04 = hBTC): the vault manager draws deposited assets
// against an internal credit token (USDCEARN / SUIEARN / HBTCEARN) and deploys them into Current MainMarket and
// external venues (e.g. Fluid). Only idle cash of the real underlying asset is counted here; vault market debt is
// excluded from borrowed, and full vault deposits are tracked separately in current-vaults.
const VAULT_MARKETS = {
  '::market_type::Market02': '0xdba34672e30cb065b1f93e3ab55318768fd6fef66c15942c9f7cb846e2f900e7::usdc::USDC',
  '::market_type::Market03': '0x0000000000000000000000000000000000000000000000000000000000000002::sui::SUI',
  '::market_type::Market04': '0xd30fb3f8914efdbeb7b8e85fae1d65dc584b44a1281f66737b92bb9f03a59d06::btc::BTC',
}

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
      const vaultEntry = Object.entries(VAULT_MARKETS).find(([suffix]) => market.type.includes(suffix))
      const vaultAsset = vaultEntry ? vaultEntry[1] : null
      const tableId = market.fields.reserves.fields.table.fields.table.fields.id.id
      const objects = await getDynamicFieldObjects({ parent: tableId })
      for (const obj of objects) {
        rows.push({
          coinType: coinTypeFromName(obj.fields.name.fields.name),
          reserve: obj.fields.value.fields,
          vaultAsset,
        })
      }
    }
    return rows
  })().catch(e => { _reserveRowsPromise = undefined; throw e })
  return _reserveRowsPromise
}

async function tvl(api) {
  for (const { coinType, reserve, vaultAsset } of await getReserveRows()) {
    if (!vaultAsset || coinType === vaultAsset) api.add(coinType, reserve.cash)
  }
}

async function borrowed(api) {
  for (const { coinType, reserve, vaultAsset } of await getReserveRows()) {
    if (vaultAsset) continue
    api.add(coinType, BigInt(reserve.debt.fields.value) / WAD)
  }
}

module.exports = {
  timetravel: false,
  methodology: 'TVL counts on-chain underlying liquidity: for each Sui market object (all Market<T> objects of the protocol package), we enumerate reserve entries in the market’s reserve table and sum Reserve.cash per asset. Borrowed counts total outstanding borrows per asset as Reserve.debt, excluding Current Vault markets (Market02–Market04) whose debt represents capital deployed by the vault manager (full vault deposits are tracked separately in current-vaults).',
  sui: { tvl, borrowed },
}
