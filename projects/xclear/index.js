const { sumTokensExport } = require('../helper/sumTokens')
const ADDRESSES = require('../helper/coreAssets.json')

// XClear: multi-asset perpetuals DEX on BNB Chain, settled in USDT. https://www.xcleardex.com
// TVL = USDT held in the CustodyVault (user deposits) plus the XClear backup reserve wallet.
// The treasury 0x7042141b22f5d44c974729847f22b3ff8616b6c2 is reported separately in projects/treasury/xclear.js.
const OWNERS = [
  '0xaEc03A13FFC9DA60b2fD986A62E989d24cD3beDC', // CustodyVault (user deposits)
  '0xf70da97812cb96acdf810712aa562db8dfa3dbef', // backup reserve wallet
]
const USDT = ADDRESSES.bsc.USDT // 0x55d398326f99059fF775485246999027B3197955

// Excluded on purpose: DepositRouter 0xDD328171946C3B03729E54F4B43ef899664b2274 (pass-through, not a custody address)

module.exports = {
  methodology: 'Counts the USDT held on BNB Chain by the XClear CustodyVault contract (user deposits) and by the XClear backup reserve wallet. The treasury is tracked separately and not counted. The DepositRouter is a pass-through and is not counted.',
  bsc: {
    tvl: sumTokensExport({
      owners: OWNERS,
      tokens: [USDT],
    }),
  },
}




















