const { get } = require('../helper/http')

const API = 'https://mixin.exinpool.com/api/v1/node/detail?symbol='

const nodes = {
  mixin: 'coingecko:mixin',
  filecoin: 'coingecko:filecoin',
  tron: 'coingecko:tron',
  nem: 'coingecko:nem',
  ethereum: 'coingecko:ethereum',
  polkadot: 'coingecko:polkadot',
  solana: 'coingecko:solana',
  dash: 'coingecko:dash',
  cosmos: 'coingecko:cosmos',
  zen: 'coingecko:zencash',
  btm: null,
  akash: 'coingecko:akash-network',
  avax: 'coingecko:avalanche-2',
  near: 'coingecko:near',
  axs: 'coingecko:axie-infinity',
  matic: null,
}

const tvl = async (api) => {
  for (const [node, coin] of Object.entries(nodes)) {
    const { data } = await get(`${API}${node}`)
    const amount = Number(data.joinedAmount)
    if (!Number.isFinite(amount) || amount < 0)
      throw new Error(`Invalid ExinPool joined amount for ${node}: ${data.joinedAmount}`)
    if (amount === 0) continue
    if (!coin)
      throw new Error(`Missing price mapping for active ExinPool ${node} node`)
    api.add(coin, amount, { skipChain: true })
  }
}

module.exports = {
  mixin: { tvl }
}
