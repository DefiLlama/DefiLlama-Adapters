const ADDRESSES = require('../helper/coreAssets.json')
const { treasuryExports } = require('../helper/treasury')
const { getConfig } = require('../helper/cache')
const { post } = require('../helper/http')

const TREASURY = '0xf7A58B05e8Ba4fDF769b5D01ee0917871210a82b' // Safe, shown on https://perpium.xyz/treasury
const PERP = '0x231e303Fc99f8Ff35fb089c707981e3767d4E6B7'
const HL_INFO = 'https://api.hyperliquid.xyz/info'
const COINS_API = 'https://perpium.xyz/api/v1/tokens'
const PAGE = 200

// Each coin has its own Hyperliquid account, funded by the coin's fees (protocol-owned). The API supplies only the
// account addresses; every balance is read from Hyperliquid. A position on a builder-deployed market (e.g. "xyz:SPCX")
// sits in that dex's own margin account.
async function getCoins() {
  const coins = []
  for (let offset = 0; ; offset += PAGE) {
    const { data: { tokens } } = await getConfig(`perpium/${offset}`, `${COINS_API}?limit=${PAGE}&offset=${offset}`)
    coins.push(...tokens)
    if (tokens.length < PAGE) break
  }
  if (!coins.length) throw new Error('Perpium: no coins returned')
  return coins
}

async function addEngineMargin(api) {
  for (const { treasury_wallet_address: user, perp_market } of await getCoins()) {
    if (!user) continue
    const dexes = perp_market?.includes(':') ? ['', perp_market.split(':')[0]] : ['']
    for (const dex of dexes) {
      const { marginSummary } = await post(HL_INFO, { type: 'clearinghouseState', user, dex })
      const value = Number(marginSummary?.accountValue)
      if (!Number.isFinite(value)) throw new Error(`Perpium: unexpected clearinghouseState for ${user}`)
      api.addUSDValue(value)
    }
  }
}

const base = treasuryExports({
  elysium: {
    tokens: [
      ADDRESSES.null, // HYPE
      ADDRESSES.elysium.WHYPE,
      ADDRESSES.elysium.kHYPE,
      ADDRESSES.elysium.USDC,
      '0xe45a355d9e9cAd2aD85F2d03E3eE3102A036acF0', // KNTQ
    ],
    owners: [TREASURY],
    ownTokens: [PERP],
  },
})

const safeTvl = base.elysium.tvl
base.elysium.tvl = async (api) => {
  await safeTvl(api)
  await addEngineMargin(api)
  return api.getBalances()
}
base.timetravel = false // Hyperliquid serves only current account state
base.misrepresentedTokens = true

module.exports = base
