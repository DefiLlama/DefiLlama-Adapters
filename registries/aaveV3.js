const { aaveV3Export } = require('../projects/helper/aave')
const { buildProtocolExports } = require('./utils')

function aaveV3ExportFn(chainConfigs) {
  return aaveV3Export(chainConfigs)
}

const configs = {
  'aave-horizon': {
    ethereum: ['0x53519c32f73fE1797d10210c4950fFeBa3b21504'],
  },
  'tydro': {
    ink: {
      poolDatas: ['0x96086C25d13943C80Ff9a19791a40Df6aFC08328'],
      // Ethena backing wallet (also excluded on aave-v3) supplies almost all of the USDT0 here, which is borrowed against USDe (USDe loop)
      blacklist_lenders: [
        { user: '0xb8734a14fbd4aa2d44e6aa830405ffc861ba313c' },
        { user: '0x3feaa7483fcfba130e68b41369dd78ff30465459' },
      ],
    },
  },
  'voltage-lending': {
    fuse: ['0x87cB512CFB0f18F4Dd9652a186922cf6A4e63213'],
  },
  'unilend-protocol': {
    unit0: {
      poolDatas: ['0x99118c1Ca7D0DC824719E740d4b4721009a267d6'],
      isInsolvent: true,
    },
  },
  'purrlend': {
    hyperliquid: { poolDatas: ['0xa8Ca6a4A485485910aA4023b9963Dfd2f3A5aeb0'], isInsolvent: true },
    megaeth: { poolDatas: ['0xfCaE4E9Acb1E5C78aa699d43c5cc0eAC5399E754'], isInsolvent: true },
  },
  // --- newly migrated aaveV3Export protocols ---
  'zentra': {
    citrea: '0x0FC811fE6bD0Be53717f9ca722E30a7bc4B90C31',
  },
  'ploutos': {
    hallmarks: [],
    base: { poolDatas: ['0x7dcb86dC49543E14A98F80597696fe5f444f58bC'], isInsolvent: true },
    arbitrum: { poolDatas: ['0x0F65a7fBCb69074cF8BE8De1E01Ef573da34bD59'], isInsolvent: true },
    polygon: { poolDatas: ['0x6A9b632010226F9bBbf2B6cb8B6990bE3F90cb0e'], isInsolvent: true },
    katana: { poolDatas: ['0x4DC446e349bDA9516033E11D63f1851d6B5Fd492'], isInsolvent: true },
    plasma: { poolDatas: ['0x9C48A6D3e859ab124A8873D73b2678354D0B4c0A'], isInsolvent: true },
    hemi: { poolDatas: ['0x0F65a7fBCb69074cF8BE8De1E01Ef573da34bD59'], isInsolvent: true },
    ethereum: { poolDatas: ['0x1A875c28610F0155D377bBD725cc59d055e2D192'], isInsolvent: true },
    avax: { poolDatas: ['0xA5217D7cceAa7DCdcc613E88DcFc98A0f145b384'], isInsolvent: true },
    hyperliquid: { poolDatas: ['0x429e14fCa77b0eC3FAf32a65d09Da97e67E82826'], isInsolvent: true },
  },
  'hyperloan': {
    hallmarks: [
      ['2025-11-01', "Start BESC Rewards on HyperLoan Protocol"],
    ],
    besc: ['0x3aDDb1f9F159326864B3d7046fB78150955e8587'],
  },
  'sake-finance': {
    soneium: ['0x2BECa16DAa6Decf9C6F85eBA8F0B35696A3200b3', '0x3b5FDb25672A0ea560E66905B97d0c818a00f5eb'],
  },
  'kittypunch-kona-lend': {
    abstract: ['0xDfc422c8793864ecD12Bc59F2024614034BcB078'],
  },
  'aqualoan': {
    bsc: ['0xDc33eAA50B8707f791478Cec324e451E20FDa7ed'],
  },
  'Eden-finance': {
    assetchain: ['0x1d0c5587b05D2FBE944c118d581C3102E06D1726'],
  },
  'lendle-isolated-markets': {
    mantle: {
      poolDatas: [
        '0xaDB43eF86581a517CED608839d4D24E49d41187c',
        '0x7E1E69937a38ec0EAb971CD1636943e534C657Ef',
        '0x6B99F330Bd277e17a092922Fb8036c9B000F9365',
        '0xc156E06e7e94a31250eF2DDeEe338f1E36C3b956',
        '0x7e31765855d6251837122e042c02518F4e1Bc3f3',
        '0xBE584AfCcAd0882d24F6cF2c27BC997b49A6c367',
        '0x60b6642207a157455746cFaF7273B4b2691e5416',
        '0x84a04bca517C77d06D2A01b44431Ccff114e82a4',
        '0xAba0f27208F05f5063887767c547e12B1235Dc41',
        '0xa53480df32d65B76cD6fCb2399786d0CFf65FD54',
        '0x79Ef83f6635Ea6BdFB0B3F7022f783ad97019F31',
        '0x69d09E0051669072914eC0bB9308aC670e214bD9',
        '0x40025ad3f5438aC971e61Ba97F9Ab1B8b818900d',
      ],
      staking: ['0x5C75A733656c3E42E44AFFf1aCa1913611F49230', '0x25356aeca4210eF7553140edb9b8026089E49396'],
    },
  },
  'edel': {
    ethereum: {
      poolDatas: ['0xf3A3F900151c092007FD495ABf3f0f6162A37501'],
      isInsolvent: true,
    }
  },
  'vena': {
    fluent: {
      poolDatas: ['0xb6eEF266933382661827E36fE3f936396e80166E']
    }
  },
  'zona': {
    pharos: {
      poolDatas: ['0xA91424C666193C2b2fb684E25dEadf03B333f49A']
    },
    robinhood: {
      poolDatas: ['0x3e477EE4B379d212B0833Af7441763355D4A1724']
    },
  },
  'kaskad': {
    igra: {
      poolDatas: ['0xFEaD8E14e58ecF72B5cD585458f07523F173E2F4']
    },
    robinhood: {
      poolDatas: ['0x9ff935c295925540077416042E3A0e1bE5276401']
    },
  },
  'velkonix': { megaeth: { poolDatas: ['0x6da56B769B42952CACA18D37Feda3015FDB2fE67'], }, },
  'oter-fi': { robinhood: { poolDatas: ['0xD95D42BAd744821af78da755C6fC012f10ad1824'], }, },
  'neverland': {
    methodology: "TVL includes Aave V3 lending pools. Staking tracks DUST locked in veDUST for governance and incentives. Borrowed amounts track debt across all lending markets.",
    monad: {
      poolDatas: [
        '0xfd0b6b6F736376F7B99ee989c749007c7757fDba', // canonical market (multi-reserve)
        '0xeEb78818C026A3c1b82804627d101e27Ce5E60CB', // isolated market (AUSD + PT-AUSD tokens)
        '0xD2638FB3b0b5cb81a6Cdc856Cb72f95CB4103C43', // isolated market (WMON + PT-shMON tokens)
        '0x5Db4aE52ec0Ac110c10e11580E6A85D66179ccb4', // isolated market (syzUSD + USDC + USDT0 + AUSD tokens) 
      ],
      staking: ['0xBB4738D05AD1b3Da57a4881baE62Ce9bb1eEeD6C', '0xAD96C3dffCD6374294e2573A7fBBA96097CC8d7c'], // dustLock, DUST
    },
  },
  'openfi': {
    pharos: { poolDatas: ['0x3EF4724f0f2fabfA0ba96AfC711D64e6BE3367Fb'] },
    bsc: { poolDatas: ['0xeFD74781D9C468FFE6a4d8CA7720E8EF0223744E'] },
  },
  'bnq': {
    hemi: '0xB3D711832d1cf0F03D34D74d8a560071d52319a3', // PoolDataProvider (PoolAddressesProvider 0x381D905bA4bc8378E09A910b4EDbC763A0F2dc92)
  },
  'trench-lending': {  pulse: ['0x5671eCEC7975Ba4061b3e349F2Af050a42c840b2'] }
}

module.exports = buildProtocolExports(configs, aaveV3ExportFn)
