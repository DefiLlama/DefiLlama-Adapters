const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokensExport } = require('../helper/unwrapLPs')

// GalaConnect bridge proxy on Ethereum: assets bridged to GalaChain are locked here.
// GALA is excluded: the bridge holds MINTER_ROLE on it and mints/burns rather than locking.
const BRIDGE = '0x9f452b7cC24e6e6FA690fe77CF5dD2ba3DbF1ED9'

const tokens = [
  ADDRESSES.null,
  ADDRESSES.ethereum.WBTC,
  ADDRESSES.ethereum.WETH,
  ADDRESSES.ethereum.USDC,
  ADDRESSES.ethereum.USDT,
  '0x1f9840a85d5af5bf1d1762f925bdaddc4201f984', // UNI
  '0x7fc66500c84a76ad7e9c93437bfc5ac33e2ddae9', // AAVE
  '0xd533a949740bb3306d119cc777fa900ba034cd52', // CRV
  '0xfe0c30065b384f05761f15d0cc899d4f9f9cc0eb',
  '0x232ce3bd40fcd6f80f3d55a522d03f25df784ee2',
  '0x163f8c2467924be0ae7b5347228cabf260318753',
  '0xd8c0b13b551718b808fc97ead59499d5ef862775',
  '0xfaba6f8e4a5e8ab82f62fe7c39859fa577269be3',
  '0xaea46a60368a7bd060eec7df8cba43b7ef41ad85',
  '0x6985884c4392d348587b19cb9eaaf157f13271cd',
  '0x57e114b691db790c35207b2e685d4a43181e6061',
  '0x39fbbabf11738317a448031930706cd3e612e1b9',
  '0xb50721bcf8d664c30412cfbc6cf7a15145234ad1',
  '0x31e4efe290973ebe91b3a875a7994f650942d28f',
  '0x0f2d719407fdbeff09d87557abb7232601fd9f29',
  '0x624d739b88429a4cac97c9282adc226620c025d1',
  '0x6c5ba91642f10282b576d91922ae6448c9d52f4e',
  '0xcd17fa52528f37facb3028688e62ec82d9417581',
  '0x58d97b57bb95320f9a05dc918aef65434969c2b2',
  '0xe344fb85b4fab79e0ef32ce77c00732ce8566244',
  '0xdbb5cf12408a3ac17d668037ce289f9ea75439d7',
  '0x3506424f91fd33084466f402d5d97f05f8e3b4af',
  '0x50327c6c5a14dcade707abad2e27eb517df87ab5',
  '0x5485a469faea1492191cfce7528ab6e58135aa4d',
  '0x55fa68bcc23bc2907261f89eb9543f11f4088271',
  '0x56072c95faa701256059aa122697b133aded9279',
  '0x808507121b80c02388fad14726482e061b8da827',
  '0xf17e65822b568b3903685a7c9f496cf7656cc6c2',
  '0x44ff8620b8ca30902395a7bd3f2407e1a091bf73',
  '0xc011a73ee8576fb46f5e1c5751ca3b9fe0af2a6f',
  '0xb045f7f363fe4949954811b113bd56d208c67b23',
  '0xb131f4a55907b10d1f0a50d8ab8fa09ec342cd74',
  '0x3c3a81e81dc49a522a592e7622a7e711c06bf354',
  '0xb62132e35a6c13ee1ee0f84dc5d40bad8d815206',
  '0x947b62edac778111fe8d8fe40b61100e61e608ce',
]

module.exports = {
  methodology: 'Counts assets locked in the GalaConnect bridge contract on Ethereum. GALA is minted and burned by the bridge, so it is not counted.',
  hallmarks: [
    ['2026-12-18', 'Bridge exploited, 3.5B GALA minted and ~$1.8M of other assets drained; bridge paused'],
  ],
  ethereum: {
    tvl: sumTokensExport({ owner: BRIDGE, tokens }),
  },
}
