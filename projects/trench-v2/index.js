const { uniTvlExport } = require('../helper/unknownTokens')

module.exports = {
  misrepresentedTokens: true,
  methodology: 'TVL is the liquidity in the Trench V2 (constant-product) pools, read from the Trench factory on PulseChain.',
  ...uniTvlExport('pulse', '0xA024e4574406BEf89e624c75758c700B5bED27C7'),
}
