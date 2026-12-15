const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokensExport } = require('../helper/unwrapLPs')

// Asset Oracle: prediction markets with on-chain settlement (https://assetoracleapp.xyz).
// Every stake is paid in USDT and held by the protocol's contracts until the market settles
// or is refunded, so TVL is the USDT those contracts hold.

const config = {
  assetchain: {
    token: '0x26E490d30e73c36800788DC6d6315946C4BbEa24', // USDT on Asset Chain
    owners: [
      '0xeEAdC533d97cC4A04c94863cad52b2b098D74c37', // Markets V6 (market manager)
      '0x334c3c70d2890b3A04e2841018697BA68177185b', // Markets V5 (earlier market manager, still holds unclaimed stakes)
      '0xC02A2621Dae6E6599d69b0773f21890c828f8F37', // Position exchange (open buy orders)
      '0x0286192214244B667Fcd20D98766F9df16e2110b', // Parlay
      '0xb6Ada3E07991a5d0BcF0Ad1c21b54BAf5F2fBd5B', // Quick Rounds BTC
      '0x24cad11c309Cf816981bc67ea5eb492f85291627', // Quick Rounds ETH
      '0xf0cbE200De65e698B9A387cdF381faBB8a90E025', // Quick Rounds GOLD
      '0x834CE3abbe3904B4364B21Af6831198B00DA085e', // Quick Rounds SOL
      '0x981083bB808eb2e777aB3F38887279B02604d94a', // Quick Rounds BNB
    ],
  },
  bsc: {
    token: ADDRESSES.bsc.USDT,
    owners: [
      '0xeEAdC533d97cC4A04c94863cad52b2b098D74c37', // Markets V6 (market manager)
      '0xC02A2621Dae6E6599d69b0773f21890c828f8F37', // Position exchange
      '0x0286192214244B667Fcd20D98766F9df16e2110b', // Parlay
    ],
  },
  base: {
    token: ADDRESSES.base.USDT,
    owners: [
      '0xA356e98F1fbCad37Cd02889a4107cD8657036D0F', // Markets V6 (market manager)
      '0xdae4D9634cC8Aad285d7E10b896e8fAB2bF9458A', // Position exchange
      '0x54B6e3BA9FF273B03F5d7DbEEC97c28BE445a4a1', // Parlay
    ],
  },
}

module.exports = {
  methodology: 'TVL is the USDT held by Asset Oracle contracts: stakes in open and unclaimed prediction markets (market manager), open buy orders on the position exchange, parlay stakes and payouts waiting to be claimed, and stakes in Quick Rounds (five-minute price rounds).',
}

Object.keys(config).forEach(chain => {
  const { token, owners } = config[chain]
  module.exports[chain] = { tvl: sumTokensExport({ owners, tokens: [token] }) }
})
