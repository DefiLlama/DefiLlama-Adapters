const ADDRESSES = require('../helper/coreAssets.json')
const axios = require('axios')

const USDC = ADDRESSES.ethereum.USDC
const API_URL = 'https://api.hyperliquid.xyz/info'

const assetsInfos = async () => {
  const payload = { "type": "spotMetaAndAssetCtxs" }
  const { data } = await axios.post(API_URL, payload)

  // "@N" in the asset contexts is the index of a pair in spotMeta.universe, not a token index
  // (HYPE is token 150 but trades as @107), so price each token from its USDC pair
  const ctxByCoin = Object.fromEntries(data[1].map((ctx) => [ctx.coin, ctx]))
  const usdcPairByToken = {}
  for (const pair of data[0].universe) {
    const [base, quote] = pair.tokens
    if (quote === 0 && !usdcPairByToken[base]) usdcPairByToken[base] = pair.name
  }

  return data[0].tokens.map((token) => {
    const ctxToken = ctxByCoin[usdcPairByToken[token.index]];
    return { ...token, ...ctxToken };
  });
}

const tvl = async (api) => {
  const assets = await assetsInfos()
  const payload = { "type": "spotClearinghouseState", "user": "0xFFfFfFffFFfffFFfFFfFFFFFffFFFffffFfFFFfF" }
  const { data } = await axios.post(API_URL, payload)

  const tokens = data.balances.map((token) => {
    const tokenHold = assets.find((item) => item.index == token.token)
    return { ...token, ...tokenHold }
  })

  const totalBalance = tokens.reduce((sum, token) => {
    const total = parseFloat(token.hold || 0);
    const markPx = parseFloat(token.markPx || 0);
    if(total * markPx > 10e9){
      return sum
    }
    return sum + (total * markPx);
  }, 0);

  return api.add(USDC, totalBalance * 1e6, { skipChain: true })
}

module.exports = {
  methodology: 'TVL represents assets locked in limit order on the spot order book',
  misrepresentedTokens: true,
  hyperliquid: { tvl }
}
