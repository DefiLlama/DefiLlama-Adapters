const { uniTvlExport } = require('../helper/unknownTokens')

// QomSwap (Uniswap V2 fork) on QOM, EVM chain ID 33303.
// Factory is router(0x6d114d36F04941dCf5dD26445AB975bf7A4f1A34).factory()
const FACTORY = '0x35e759b084d97919138ac8cbc8182fe68dcf69c3'

module.exports = {
  methodology: 'TVL is the value of tokens held in QomSwap (Uniswap V2 fork) liquidity pairs on QOM, read on-chain from the factory. As in the standard Uniswap V2 helper, a pair is valued as 2x its priced side: QOMX (priced through its BSC token) is the base asset, so the Q/QOMX and QSWAP/QOMX pools count 2x their QOMX reserves. Q and QSWAP have no price source yet and are not counted on their own.',
  ...uniTvlExport('qom_chain', FACTORY),
}
