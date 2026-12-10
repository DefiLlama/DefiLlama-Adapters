const { sumTokensExport } = require('../helper/sumTokens')
const ADDRESSES = require('../helper/coreAssets.json')

// XClear: multi-asset perpetuals DEX on BNB Chain, settled in USDT. https://www.xcleardex.com
// CustodyVault holds the USDT deposited by users; TVL is its USDT balance only.
const CUSTODY_VAULT = '0xaEc03A13FFC9DA60b2fD986A62E989d24cD3beDC' // BSC CustodyVault
const USDT = ADDRESSES.bsc.USDT // 0x55d398326f99059fF775485246999027B3197955

// Excluded on purpose:
// - DepositRouter 0xDD328171946C3B03729E54F4B43ef899664b2274
// - platform reserves listed at https://api.xcleardex.com/v1/listing/reserves (reported separately as treasury, not TVL)

module.exports = {
  methodology: 'Counts the USDT held in the XClear CustodyVault contract on BNB Chain, which holds the USDT deposited by users. The DepositRouter and the platform treasury reserves are not counted.',
  bsc: {
    tvl: sumTokensExport({
      owner: CUSTODY_VAULT,
      tokens: [USDT],
    }),
  },
}
