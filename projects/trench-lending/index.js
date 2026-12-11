const { aaveV3Export } = require('../helper/aave')

// Trench Lending: an Aave v3 fork on PulseChain (AaveProtocolDataProvider below)
module.exports = aaveV3Export({
  pulse: ['0x5671eCEC7975Ba4061b3e349F2Af050a42c840b2'],
})
