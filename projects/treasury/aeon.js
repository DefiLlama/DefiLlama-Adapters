const ADDRESSES = require('../helper/coreAssets.json')
const { nullAddress, treasuryExports } = require('../helper/treasury')

const AEON = '0xbf8e8f0e8866a7052f948c16508644347c57aba3'
const aBasUSDC = '0x4e65fE4DbA92790696d040ac24Aa414708F5c0AB' // Aave v3 Base aUSDC, the Safe supplies its USDC there

// wallets listed on https://www.aeon.fun/transparency
const BASE_WALLETS = [
  '0xf1e958db7d1e4c074377946018ad645db4fb158e', // Treasury Safe (3-of-3)
  '0x67976cebb5266b50a08c0dcb676e03baf305e3a2', // Deployer wallet, receives the swap fee
  '0x82c3ed288b20ff6007caf174712a58f22e08afbb', // buyback wallet, funded by the Safe
  '0xf0c0b943487A895Bb2e889C4aCb048F3422D5D62', // client payments wallet (security work)
]

const SOLANA_WALLETS = [
  '8mjMdpdLLt8TPtBtghZmMGnVDAvDmsJZhkBypyDusnCY',
  'E3WDuSNakCyA24hnFiqJQohZw4kehcSjxj2HpFSNycQn',
]

module.exports = treasuryExports({
  base: {
    owners: BASE_WALLETS,
    ownTokens: [AEON],
    tokens: [
      nullAddress,
      ADDRESSES.base.WETH,
      ADDRESSES.base.USDC,
      aBasUSDC,
    ],
  },
  solana: {
    owners: SOLANA_WALLETS,
  },
})
