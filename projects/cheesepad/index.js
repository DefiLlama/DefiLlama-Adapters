const ADDRESSES = require('../helper/coreAssets.json')
const { getLogs2 } = require('../helper/cache/getLogs')
const { getCoreAssets } = require('../helper/tokenMapping')

// CheesePad launchpad (diamond proxy) on BNB Chain. Every sale / Melt Curve is registered here.
const LAUNCHPAD = '0xD9CcE715619fA9082d21375B6B37A3a0d99138F4'
// CheeseLock: LP and token locker, 0x1E7826b7E3244aDB5e137A5F1CE49095f6857140

const abi = {
  getPoolCount: 'uint256:getPoolCount',
  getPoolByIndex: 'function getPoolByIndex(uint256) view returns (tuple(uint256 index, uint8 poolType, address owner, address token, address currency, address fundManager, address router, uint256, uint256, uint256, uint256, uint256, uint256, uint256, uint256, uint256, uint256, uint256, uint256, uint256, uint256, uint256, uint256, uint256, uint8, uint8 state, uint256, uint256, uint256, uint256, uint256, int256, string, string, bytes32, bytes32, bytes32, uint256, uint256, uint256, bool))',
  getMicroSalesCount: 'uint256:getMicroSalesCount',
  getMicroSale: 'function getMicroSale(uint256) view returns (tuple(uint256 index, uint8 microSaleType, address owner, address token, address currency, address fundManager, address router, uint256, uint256, uint256, uint256, uint256, uint256, uint8 state, uint256, uint256, uint256, uint256, uint256, string, string, uint256, uint256, int256))',
  vaultCurrency: 'address:currency',
  lpLockedCount: 'uint256:allLpTokenLockedCount',
  normalLockedCount: 'uint256:allNormalTokenLockedCount',
  lpLockedInfo: 'function getCumulativeLpTokenLockInfo(uint256 start, uint256 end) view returns (tuple(address token, address factory, uint256 amount)[])',
  normalLockedInfo: 'function getCumulativeNormalTokenLockInfo(uint256 start, uint256 end) view returns (tuple(address token, address factory, uint256 amount)[])',
  balanceOf: 'function balanceOf(address) view returns (uint256)',
  totalSupply: 'function totalSupply() view returns (uint256)',
  getReserves: 'function getReserves() view returns (uint112 reserve0, uint112 reserve1, uint32 blockTimestampLast)',
}

const curveCreated = 'event BondingCurvePoolCreated(uint256 indexed index, address indexed fundManager, address owner, address token, address quoteToken, uint256 timestamp)'
const protectionFunded = 'event ProtectionFunded(address indexed fm, address vault, uint256 fund, uint256 totalPositionTokens, uint256 windowEnd)'

// Pool / MicroSale state enum: Active = 0, Finalized = 1, Cancelled = 2
const STATE_FINALIZED = 1

const config = {
  bsc: {
    launchpad: LAUNCHPAD,
    cheeseLock: '0x1E7826b7E3244aDB5e137A5F1CE49095f6857140',
    fromBlock: 68571434,
    curveFromBlock: 111221100,
    // SPCXB is an allowed CheesePad quote token and pairs with some locked LPs, but it is not in coreAssets
    extraQuoteTokens: ['0xbe9d156892e55e7154bcd3cb0fea677f9d3103e1'],
  },
}

// Set to true to stop counting finalized sales
const SKIP_FINALIZED_SALES = false

async function saleEscrow(api) {
  const { launchpad, fromBlock, curveFromBlock } = config[api.chain]

  const pools = await api.fetchList({ lengthAbi: abi.getPoolCount, itemAbi: abi.getPoolByIndex, target: launchpad })
  const microSales = await api.fetchList({ lengthAbi: abi.getMicroSalesCount, itemAbi: abi.getMicroSale, target: launchpad })
  const curves = await getLogs2({ api, target: launchpad, eventAbi: curveCreated, fromBlock: curveFromBlock, extraKey: 'curves' })
  const protections = await getLogs2({ api, target: launchpad, eventAbi: protectionFunded, fromBlock, extraKey: 'protections' })
  const vaults = protections.map(l => l.vault)
  const vaultCurrencies = await api.multiCall({ abi: abi.vaultCurrency, calls: vaults })

  const keep = s => !SKIP_FINALIZED_SALES || Number(s.state) !== STATE_FINALIZED
  const tokensAndOwners = [
    ...pools.filter(keep).map(p => [p.currency, p.fundManager]),
    ...microSales.filter(keep).map(m => [m.currency, m.fundManager]),
    ...curves.map(c => [c.quoteToken, c.fundManager]),
    ...vaults.map((v, i) => [vaultCurrencies[i], v]),
  ]
  return api.sumTokens({ tokensAndOwners })
}

// Tokens currently locked in CheeseLock. Both lists are read because an LP token that was first
// locked with isLpToken = false is filed under "normal" tokens; non-LP tokens are dropped below.
async function lockedTokens(api, cheeseLock) {
  const [lpCount, normalCount] = await Promise.all([
    api.call({ target: cheeseLock, abi: abi.lpLockedCount }),
    api.call({ target: cheeseLock, abi: abi.normalLockedCount }),
  ])
  const lists = await Promise.all([
    Number(lpCount) > 0 ? api.call({ target: cheeseLock, abi: abi.lpLockedInfo, params: [0, Number(lpCount) - 1] }) : [],
    Number(normalCount) > 0 ? api.call({ target: cheeseLock, abi: abi.normalLockedInfo, params: [0, Number(normalCount) - 1] }) : [],
  ])
  return [...new Set(lists.flat().map(i => i.token.toLowerCase()))]
}

// Locked Uniswap V2 style LP tokens, valued like DefiLlama's locker adapters (PinkSale, UNCX, Team Finance):
// for an LP paired with a quote asset, count (locked LP / total supply) x the pool's quote reserve, twice.
// Locked plain tokens (team allocations etc.) are not counted.
async function cheeseLockLPs(api) {
  const { cheeseLock, extraQuoteTokens } = config[api.chain]
  const quotes = new Set([...getCoreAssets(api.chain), ADDRESSES.null, ...extraQuoteTokens].map(t => t.toLowerCase()))

  const tokens = await lockedTokens(api, cheeseLock)
  const [token0s, token1s] = await Promise.all([
    api.multiCall({ abi: 'address:token0', calls: tokens, permitFailure: true }),
    api.multiCall({ abi: 'address:token1', calls: tokens, permitFailure: true }),
  ])
  const lps = tokens.filter((_, i) => token0s[i] && token1s[i])

  const [locked, supplies, reserves] = await Promise.all([
    api.multiCall({ abi: abi.balanceOf, calls: lps.map(lp => ({ target: lp, params: [cheeseLock] })), permitFailure: true }),
    api.multiCall({ abi: abi.totalSupply, calls: lps, permitFailure: true }),
    api.multiCall({ abi: abi.getReserves, calls: lps, permitFailure: true }),
  ])

  lps.forEach((lp, i) => {
    if (!locked[i] || !supplies[i] || !reserves[i] || !(+supplies[i] > 0)) return
    const t0 = token0s[tokens.indexOf(lp)].toLowerCase()
    const t1 = token1s[tokens.indexOf(lp)].toLowerCase()
    const share = Math.min(1, Number(locked[i]) / Number(supplies[i]))
    const q0 = quotes.has(t0)
    const q1 = quotes.has(t1)
    if (q0 && q1) {
      api.add(t0, Number(reserves[i].reserve0) * share)
      api.add(t1, Number(reserves[i].reserve1) * share)
    } else if (q0) {
      api.add(t0, Number(reserves[i].reserve0) * share * 2)
    } else if (q1) {
      api.add(t1, Number(reserves[i].reserve1) * share * 2)
    }
    // LPs with no quote-asset side are skipped
  })
}

async function tvl(api) {
  await saleEscrow(api)
  await cheeseLockLPs(api)
}

module.exports = {
  methodology: 'Counts two things on BNB Chain. (1) Sale escrow: the quote assets (BNB, stablecoins or other allowed quote tokens) held in every CheesePad presale, fair launch, subscription and MicroSale fund manager, each Melt Curve bonding-curve fund manager before graduation, and each Protected Sale vault. (2) CheeseLock: the LP tokens locked in the CheeseLock locker. Each locked LP is unwrapped into its underlying tokens and valued from its quote-asset side (twice the quote reserve times the locked share); LP tokens with no quote-asset side are skipped. Project tokens, including tokens locked in CheeseLock as team allocations, are not counted.',
  misrepresentedTokens: true,
}

Object.keys(config).forEach(chain => {
  module.exports[chain] = { tvl }
})
