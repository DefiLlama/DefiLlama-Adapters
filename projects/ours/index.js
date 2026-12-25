const { bsc: { USDC } } = require('../helper/coreAssets.json')
const store = '0x046954977115a029684e1269df4148B9398C131a'
const vault = '0x2c9782B4FDa926135a47Ae99D00E4f1338773B75'
// keccak256(abi.encode("MARKET_LIST"))
const marketList = '0xcdac201abd09598973b1365dbbaeb65ff0f370d30bb5c7440dc3341f570b2e38'

async function tvl(api) {
  const count = await api.call({ target: store, abi: 'function getAddressCount(bytes32) view returns (uint256)', params: [marketList] })
  const owners = new Set([vault.toLowerCase()])
  for (let start = 0; start < Number(count); start += 100) {
    const markets = await api.call({
      target: store, abi: 'function getAddressValuesAt(bytes32,uint256,uint256) view returns (address[])',
      params: [marketList, start, Math.min(start + 100, Number(count))],
    })
    for (const market of markets) owners.add(market.toLowerCase())
  }
  return api.sumTokens({ tokens: [USDC], owners: [...owners] })
}

module.exports = {
  methodology: 'USDC held in the trading vault and unique perpetual markets. Excludes LP receipts, treasury, rewards and fee reserves.',
  bsc: { tvl },
}
