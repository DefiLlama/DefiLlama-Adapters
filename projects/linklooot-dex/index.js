const { getUniTVL } = require('../helper/unknownTokens')

module.exports = {
  misrepresentedTokens: true,
  linklooot: {
    tvl: getUniTVL({
      factory: '0x7fB244Eb94e0f7E97e4B99cBfF43D1FbF52EE5b1',
      useDefaultCoreAssets: true,
      fetchBalances: true,
    })
  }
}
