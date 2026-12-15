const ADDRESSES = require('../helper/coreAssets.json')
const { getCoreAssets } = require('../helper/tokenMapping')

const abi = {
  lpLockedCount: 'uint256:allLpTokenLockedCount',
  normalLockedCount: 'uint256:allNormalTokenLockedCount',
  lpLockedInfo: 'function getCumulativeLpTokenLockInfo(uint256 start, uint256 end) view returns (tuple(address token, address factory, uint256 amount)[])',
  normalLockedInfo: 'function getCumulativeNormalTokenLockInfo(uint256 start, uint256 end) view returns (tuple(address token, address factory, uint256 amount)[])',
  balanceOf: 'function balanceOf(address) view returns (uint256)',
  totalSupply: 'function totalSupply() view returns (uint256)',
  getReserves: 'function getReserves() view returns (uint112 reserve0, uint112 reserve1, uint32 blockTimestampLast)',
}

const config = {
  bsc: {
    cheeseLock: '0x1E7826b7E3244aDB5e137A5F1CE49095f6857140',
    // SPCXB is an allowed CheesePad quote token and pairs with some locked LPs, but it is not in coreAssets
    extraQuoteTokens: ['0xbe9d156892e55e7154bcd3cb0fea677f9d3103e1'],
  },
}

// Tokens currently locked in CheeseLock. Both lists are read because an LP token that was first
// locked with isLpToken = false is filed under "normal" tokens; non-LP tokens are dropped below.
async function lockedTokens(api, cheeseLock) {
  const lpCount = await api.call({ target: cheeseLock, abi: abi.lpLockedCount })
  const normalCount = await api.call({ target: cheeseLock, abi: abi.normalLockedCount })
  const lpList = Number(lpCount) > 0 ? await api.call({ target: cheeseLock, abi: abi.lpLockedInfo, params: [0, Number(lpCount) - 1] }) : []
  const normalList = Number(normalCount) > 0 ? await api.call({ target: cheeseLock, abi: abi.normalLockedInfo, params: [0, Number(normalCount) - 1] }) : []
  return [...new Set([...lpList, ...normalList].map(i => i.token.toLowerCase()))]
}

// Locked Uniswap V2 style LP tokens, valued like DefiLlama's locker adapters (PinkSale, UNCX, Team Finance):
// for an LP paired with a quote asset, count (locked LP / total supply) x the pool's quote reserve, twice.
// Locked plain tokens (team allocations etc.) are not counted.
async function tvl(api) {
  const { cheeseLock, extraQuoteTokens } = config[api.chain]
  const quotes = new Set([...getCoreAssets(api.chain), ADDRESSES.null, ...extraQuoteTokens].map(t => t.toLowerCase()))

  const tokens = await lockedTokens(api, cheeseLock)
  const token0s = await api.multiCall({ abi: 'address:token0', calls: tokens, permitFailure: true })
  const token1s = await api.multiCall({ abi: 'address:token1', calls: tokens, permitFailure: true })
  const lps = tokens.filter((_, i) => token0s[i] && token1s[i])

  const locked = await api.multiCall({ abi: abi.balanceOf, calls: lps.map(lp => ({ target: lp, params: [cheeseLock] })), permitFailure: true })
  const supplies = await api.multiCall({ abi: abi.totalSupply, calls: lps, permitFailure: true })
  const reserves = await api.multiCall({ abi: abi.getReserves, calls: lps, permitFailure: true })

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

module.exports = {
  methodology: 'Counts the LP tokens locked in the CheeseLock locker on BNB Chain. Each locked LP is unwrapped into its underlying tokens and valued from its quote-asset side (twice the quote reserve times the locked share); LP tokens with no quote-asset side are skipped. Project tokens, including tokens locked in CheeseLock as team allocations, are not counted.',
  misrepresentedTokens: true,
}

Object.keys(config).forEach(chain => {
  module.exports[chain] = { tvl }
})
