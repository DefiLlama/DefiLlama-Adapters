const ADDRESSES = require('../helper/coreAssets.json')
const { treasuryExports } = require('../helper/treasury')

// XClear treasury on BNB Chain (also listed at https://api.xcleardex.com/v1/listing/reserves)
const TREASURY = '0x7042141b22f5d44c974729847f22b3ff8616b6c2'

module.exports = treasuryExports({
  bsc: {
    owners: [TREASURY],
    tokens: [ADDRESSES.bsc.USDT],
    fetchCoValentTokens: false,
  },
})











