const { getLogs2 } = require('../helper/cache/getLogs')
const { sumTokens2 } = require('../helper/unwrapLPs')
const { staking } = require('../helper/staking')

// HyperEVM: every option lives in its own account (a clone made by the book) that holds USDC on
// HyperCore and hedges with perps there. The book reads an account's HyperCore value through the
// precompiles: spot USDC + main-perp account value (+ a HIP-3 dex's account value when asked).
const books = [
  { book: '0xe0da4c2ef54f29c443c70358707c8eb1ebe527ae', fromBlock: 53700000 }, // book v5
  { book: '0x0de4fe168eb730da6c8eeea1c8f0a748471cc179', fromBlock: 52780000 }, // spreads book
  { book: '0xd496f1b14364eb1e18647ea32d553a9a7d546f7a', fromBlock: 52780000 }, // book v4
]

const abi = {
  AccountCreated: 'event AccountCreated(address indexed owner, address account)',
  Opened: 'event Opened(uint256 indexed id, address indexed owner, address account, uint32 marketId, bool isCall, uint256 strike, uint256 units, uint256 vol, uint64 expiry, uint256 budget, uint256 need)',
  market: 'function market(uint256 id) view returns ((uint32 orderAsset, uint32 readId, uint32 dex, uint8 szDecimals, uint8 maxLeverage, uint8 maxSizeX, bool coverable, bool live))',
  totalOf: 'function totalOf(address account, uint32 dex) view returns (int256)',
}

async function hyperliquidTvl(api) {
  let usd = 0n
  for (const { book, fromBlock } of books) {
    const created = await getLogs2({ api, target: book, eventAbi: abi.AccountCreated, fromBlock, extraKey: 'accounts' })
    const opened = await getLogs2({ api, target: book, eventAbi: abi.Opened, fromBlock, extraKey: 'opened' })
    const accounts = [...new Set(created.map(i => i.account.toLowerCase()))]
    if (!accounts.length) continue

    // HIP-3 dexes each account has traded on: its money there is outside the main-perp value
    const marketIds = [...new Set(opened.map(i => Number(i.marketId)))]
    const markets = await api.multiCall({ abi: abi.market, target: book, calls: marketIds })
    const dexOf = Object.fromEntries(marketIds.map((id, i) => [id, Number(markets[i].dex)]))
    const dexes = {}
    for (const { account, marketId } of opened) {
      const dex = dexOf[Number(marketId)]
      if (dex) (dexes[account.toLowerCase()] ??= new Set()).add(dex)
    }

    // totalOf reads HyperCore precompiles: many nodes answer them only at the latest block, and they
    // revert inside Multicall3, so each account is read with its own call at latest
    const totalOf = (params) => api.call({ abi: abi.totalOf, target: book, params, block: 'latest' })
    const mainOf = {}
    for (const a of accounts) mainOf[a] = BigInt(await totalOf([a, 0]))
    const totals = { ...mainOf }
    for (const a of accounts)
      for (const d of dexes[a] ?? []) totals[a] += BigInt(await totalOf([a, d])) - mainOf[a] // totalOf(a, dex) already includes the main part
    for (const t of Object.values(totals)) if (t > 0n) usd += t
  }
  api.addCGToken('usd-coin', Number(usd) / 1e6)
}

// Elysium: the call book holds each option's USDC and the tokens that hedge it.
const ELY_BOOK = '0x0c257e3444cdeb326982c8759d63637d0f0487c8'
const ELY_USDC = '0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65'
const KNTQ = '0xe45a355d9e9cad2ad85f2d03e3ee3102a036acf0'
const MONTRA = '0x063f7cc5339f92a5fd7baf3d22233044fda1f327'
const YTR = '0x5ebd8efb0ff0387702365ec0baccda20621f54eb'
const YTR_VAULT = '0xad81960c747ba6b0e5fd604bb16439547e382bcf'

async function elysiumTvl(api) {
  return sumTokens2({ api, owner: ELY_BOOK, tokens: [ELY_USDC, KNTQ, MONTRA] })
}

module.exports = {
  timetravel: false, // HyperCore values cannot be read at past blocks
  methodology: 'TVL is the USDC traders deposit for their options. On HyperEVM each option has its own account, which holds that USDC on HyperCore and hedges with perps there; the book contract reports each account\'s HyperCore value (spot USDC plus perp account value, including HIP-3 dexes it traded on), and accounts below zero count as zero. On Elysium the call book holds the options\' USDC and the KNTQ and MONTRA bought as their hedge. YTR held as a hedge is left out. Staking is YTR staked in the yutori vault on Elysium.',
  hyperliquid: { tvl: hyperliquidTvl },
  elysium: { tvl: elysiumTvl, staking: staking(YTR_VAULT, YTR) },
}
