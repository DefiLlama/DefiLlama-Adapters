const ADDRESSES = require('../projects/helper/coreAssets.json')
const { uniV3Export } = require('../projects/helper/uniswapV3')
const { buildProtocolExports } = require('./utils')

const uniV3Configs = {
  'blotswap-v3': {
    start: '2026-03-25',
    methodology: 'Token balances of every BlotSwap V3 (concentrated liquidity) pool on Ink, discovered from factory PoolCreated events. Staking counts the BLOT held by the two Blot staking contracts (perp boost and Reflections) and is not part of TVL.',
    ink: {
      factory: '0x8FAacd578f247650dB8e8d6dEa8D4Cf0EEee5277',
      fromBlock: 40962646,
      staking: [['0x4f921D5A54272586ebbf548984a5501Cc75A01E7', '0xaDfC128A1bE6E0aDC56251Ac8bc07840856D40b4'], '0x05cF7fD68D07bFE5157b19d899e2efdF3ab11C63'], // BLOT
    },
  },
  'peddleswap-v3': {
    start: '2026-09-12',
    methodology: 'Token balances in PeddleSwap V3 pools on Robinhood Chain, Base, Arc, Anubis, BNB Chain and Elysium, discovered from factory PoolCreated events.',
    robinhood: { factory: '0xd0E25fD59A18f9728E11A04a24CaF0982231cf95', fromBlock: 61044184 },
    base: { factory: '0x8f5890e843C89a7f963ecdEFF84D0900518AE106', fromBlock: 51852483 },
    arc: { factory: '0x94C0883ec4A24BD69610bdD408Fd8263119827A2', fromBlock: 23924352 },
    anubi: { factory: '0xE645978542a389697c235763DacD2eb960295656', fromBlock: 18380937 },
    bsc: { factory: '0xe16e255745B1403991D892DF4002ec668a1FE429', fromBlock: 136324000 },
    elysium: { factory: '0xe16e255745B1403991D892DF4002ec668a1FE429', fromBlock: 12498620 },
  },
  'bbbfi-swap-v3': {
    methodology: 'Token balances in BBBFi-owned V3 pools on XDC and BSC, discovered from factory PoolCreated events. Tokens retain their original chain and address for DefiLlama pricing. Staked position NFTs are not counted a second time; reward budgets and bridge reserves are excluded.',
    xdc: { factory: '0x5037e5B64B677311Ed5332eee7b8C766fFe24088', fromBlock: 106991944 },
    bsc: { factory: '0x33c27c73003666C61136B8b5c0C4e91939Ec95E3', fromBlock: 120709856 },
  },
  'noxa-fi-v3': {
    megaeth: { factory: '0x1201EB5081eabc99b23DD952C1BFA5ea090d8779', fromBlock: 249856 },
    monad: { factory: '0x35af92183701E54f751f8b0376da7F9b151bf5A5', fromBlock: 42804409 },
    berachain: { factory: '0x0742d64925e4c78cb1baffce2fa1dceba8cf133c', fromBlock: 16694222 },
    sonic: { factory: '0x630957Cf4582baDa8B583B5A9476a7108cFdE0A4', fromBlock: 11885860 },
    somnia: { factory: '0x0742D64925E4C78cb1bAFfce2fA1dceBa8Cf133c', fromBlock: 152175636 },
    '0g': { factory: '0xCd0BB681056b6Fc96E86a4cE0A9644B39bC90a53', fromBlock: 32000000 },
    plasma: { factory: '0xE7d4E64079FE467A21801B36Ccc6D9B3F66BD372', fromBlock: 1871468 },
    stable: { factory: '0x8b051B804684A0914a62a22145206bE5AB022D8f', fromBlock: 10757086 },
    katana: { factory: '0x0742D64925E4C78cb1bAFfce2fA1dceBa8Cf133c', fromBlock: 3425888 },
    hyperliquid: { factory: '0x0742d64925e4c78cb1baffce2fa1dceba8cf133c', fromBlock: 10002856 },
  },
  // --- previously consolidated ---
  'blasterswap-v3': { blast: { factory: '0x1A8027625C830aAC43aD82a3f7cD6D5fdCE89d78', fromBlock: 4308657 } },
  'comet-swap-v3': { astar: { factory: '0x2C1EEf5f87F4F3194FdAAfa20aE536b1bA49863b', fromBlock: 12168518 } },
  'warpx-v3': { megaeth: { factory: '0xf67cF9d6FC433e97Ec39Ae4b7E4451B56B171C8a', fromBlock: 4630394 } },
  'sailfish-v3': { occ: { factory: '0x963A7f4eB46967A9fd3dFbabD354fC294FA2BF5C', fromBlock: 142495 } },
  'tradegpt': { '0g': { factory: '0x6F3945Ab27296D1D66D8EEb042ff1B4fb2E0CE70', fromBlock: 5711733 } },
  'bond': { '0g': { factory: '0xBDDB3aCF0A90029a1e7ebC3F82C7D9391C429A75', fromBlock: 32738449 } },
  'ultrasolid-v3': { hyperliquid: { factory: '0xD883a0B7889475d362CEA8fDf588266a3da554A1', fromBlock: 10742640 } },
  'juiceswap': { citrea: { factory: '0xd809b1285aDd8eeaF1B1566Bf31B2B4C4Bba8e82', fromBlock: 2651539 } },
  'weero-v3': { klaytn: { factory: '0x6603E53b4Ae1AdB1755bAF62BcbF206f90874178', fromBlock: 186673202 } },
  'lynex': {
    linea: {
      factory: '0x622b2c98123D303ae067DB4925CD6282B3A08D0F',
      fromBlock: 143660,
      isAlgebra: true,
      blacklistedTokens: ['0xb79dd08ea68a908a97220c76d19a6aa9cbde4376', '0x1e1f509963a6d33e169d9497b11c7dbfe73b7f13'],
      staking: ['0x8D95f56b0Bac46e8ac1d3A3F12FB1E5BC39b4c0c', '0x1a51b19CE03dbE0Cb44C1528E34a7EDD7771E9Af'], // [stakingContract, LYNX]
    },
  },
  'goblin-dex': {
    smartbch: { factory: '0x08153648C209644a68ED4DC0aC06795F6563D17b', fromBlock: 14169895, staking: ['0xfA3D02c971F6D97076b8405500c2210476C6A5E8', '0x56381cb87c8990971f3e9d948939e1a95ea113a3'] },
    base: { factory: '0xE82Fa4d4Ff25bad8B07c4d1ebd50e83180DD5eB8', fromBlock: 21481309, staking: ['0x866932399DEBdc1694Da094027137Ebb85D97206', '0xcdba3e4c5c505f37cfbbb7accf20d57e793568e3'] },
    bsc: { factory: '0x30D9e1f894FBc7d2227Dd2a017F955d5586b1e14', fromBlock: 42363117, staking: ['0xb4d117f9c404652030f3d12f6de58172317a2eda', '0x701aca29ae0f5d24555f1e8a6cf007541291d110'] },
  },
  'basexfi': {
    base: { factory: '0xdC323d16C451819890805737997F4Ede96b95e3e', fromBlock: 4159800 },
  },
  'basex': {
    base: { factory: '0x38015d05f4fec8afe15d7cc0386a126574e8077b', fromBlock: 3152527 },
  },
  'bdex-v3': {
    bot: {
      factory: '0x1C51c173323ec11BB4e3C4fD2314c225Dc4b5419',
      fromBlock: 143372,
    },
  },
  'betterswap-v3': {
    vechain: { factory: '0xf9f1722f95d036efbd1352d84e3a3755f8027b39', fromBlock: 25403238 },
  },
  'mute-cl': {
    era: { factory: '0x488A92576DA475f7429BC9dec9247045156144D3', fromBlock: 32830523, permitFailure: true },
  },
  'solidly-v3': {
    hallmarks: [['2023-09-03', 'Solidly V3 launch']],
    ethereum: { factory: '0x70fe4a44ea505cfa3a57b95cf2862d4fd5f0f687', fromBlock: 18044650 },
    optimism: { factory: '0x70fe4a44ea505cfa3a57b95cf2862d4fd5f0f687', fromBlock: 115235065 },
    base: { factory: '0x70fe4a44ea505cfa3a57b95cf2862d4fd5f0f687', fromBlock: 9672720, permitFailure: true },
    arbitrum: { factory: '0x70fe4a44ea505cfa3a57b95cf2862d4fd5f0f687', fromBlock: 173576189, permitFailure: true },
    fantom: { factory: '0x70fe4a44ea505cfa3a57b95cf2862d4fd5f0f687', fromBlock: 73057898, permitFailure: true },
    sonic: { factory: '0x777fAca731b17E8847eBF175c94DbE9d81A8f630', fromBlock: 514659, permitFailure: true },
  },
  'prism-dex': {
    start: 7845865,
    deadFrom: '2026-09-09',
    hallmarks: [['2026-09-09', 'Prism DEX shut down']],
    megaeth: { factory: '0x1adb8f973373505bb206e0e5d87af8fb1f5514ef', fromBlock: 7845865 },
  },
  'superswap-v3': {
    optimism: { factory: '0xe52a36Bb76e8f40e1117db5Ff14Bd1f7b058B720', fromBlock: 124982239 },
  },
  'summitx-finance': {
    camp: { factory: '0xBa08235b05d06A8A27822faCF3BaBeF4f972BF7d', fromBlock: 1 },
  },
  'stationdex-v3': {
    deadFrom: '2025-01-01',
    xlayer: { factory: '0xA7c6d971586573CBa1870b9b6A281bb0d5f853bC', fromBlock: 451069 },
  },
  // --- auto-extracted ---
  '9inch-io-v3': {
    pulse: {
      factory: '0xCfd33C867C9F031AadfF7939Cb8086Ee5ae88c41',
      fromBlock: 20357155,
    },
  },
  '9mm-v3': {
    pulse: {
      factory: '0xe50dbdc88e87a2c92984d794bcf3d1d76f619c68',
      fromBlock: 18942139,
    },
    base: {
      factory: '0x7b72C4002EA7c276dd717B96b20f4956c5C904E7',
      fromBlock: 15754625,
    },
    sonic: {
      factory: '0x924aee3929C8A45aC9c41e9e9Cdf3eA761ca75e5',
      fromBlock: 10079213,
    },
  },
  'aethonswap': {
    monad: {
      factory: '0x05aA1d36F78D1242C40b3680d38EB1feE7060c20',
      fromBlock: 31728497,
      isAlgebra: true,
      permitFailure: true,
    },
  },
  'agni-fi': {
    mantle: {
      factory: '0x25780dc8Fc3cfBD75F33bFDAB65e969b603b2035',
      fromBlock: 35714,
    },
  },
  'algebra-v2': {
    avax: {
      factory: '0xa2A92Bb449CCa49b810C84c0efC36a88431655f2',
      fromBlock: 31662680,
      isAlgebra: true,
    },
  },
  'alienbase-v3': {
    methodology: 'Token balances in Alien Base V3 pools, including liquidity managed by the vaults.',
    base: {
      factory: '0x0Fd83557b2be93617c9C1C1B6fd549401C74558C',
      fromBlock: 7150708,
      permitFailure: true,
    },
  },
  'ammos-fi': {
    mantle: {
      factory: '0x636eA278699A300d3A849aB2cE36c891C4eE3Da0',
      fromBlock: 20634,
    },
  },
  'apertureSwap': {
    manta: {
      factory: '0x5bd1F6735B80e58aAC88B8A94836854d3068a13a',
      fromBlock: 41427,
    },
  },
  'aquadex-v3': {
    water: {
      factory: '0xc8F2534FF7c88EFeacF4Fdb0E81D87c6235C3bEA',
      fromBlock: 1,
    },
  },
  'arbitrumexchange-v3': {
    arbitrum: {
      factory: '0x855f2c70cf5cb1d56c15ed309a4dfefb88ed909e',
      fromBlock: 86863305,
    },
  },
  'arch-fi': {
    btnx: {
      factory: '0x57Fd247Ce7922067710452923806F52F4b1c2D34',
      fromBlock: 674333,
      isAlgebra: true,
    },
  },
  'arthswap-v3': {
    astar: {
      factory: '0x69E92b56e4BF4C0FFa2cFB087c7EA47E846a7244',
      fromBlock: 3957189,
    },
    astrzk: {
      factory: '0xAeaaf0e2c81Af264101B9129C00F4440cCF0F720',
      fromBlock: 179999,
    },
  },
  'assetchain-swap': {
    assetchain: {
      factory: '0xa9d53862D01190e78dDAf924a8F497b4F8bb5163',
      fromBlock: 17598,
    },
  },
  'astarexchangev3': {
    astar: {
      factory: '0x0bA242809B5b8AC2C362372807bc616fc620DB97',
      fromBlock: 3333333,
    },
  },
  'atlantis': {
    monad: {
      factory: '0x10253594a832f967994b44f33411940533302acb',
      fromBlock: 35520610,
      isAlgebra: true,
    },
  },
  'Atlantis-algebra': {
    sonic: {
      factory: '0x7C839669a12FAE0BFBE2F6a16516Dd2ADc2F1a1b',
      fromBlock: 33883713,
      isAlgebra: true,
    },
  },
  'atlas-exchange': {
    hemi: {
      factory: '0x841Fc6E05ed09f6540899ABF361CD922006FE238',
      fromBlock: 1291436,
      isAlgebra: true,
    },
  },
  'axion-finance-v3': {
    taiko: {
      factory: '0x0526521166748a61A6fd24effa48FEF98F34b9e4',
      fromBlock: 868506,
    },
  },
  'babydoge-algebra': {
    bsc: {
      factory: '0xda3285630ee68b94e9ba484e11512f586634d593',
      fromBlock: 54100671,
      isAlgebra: true,
    },
  },
  'bagelswap': {
    base: {
      factory: '0xFAa5F5F4a3c6ed4446F7B6014322C954d218690C',
      fromBlock: 2523289,
    },
  },
  'beam-dex': {
    zeta: {
      factory: '0x28b5244B6CA7Cb07f2f7F40edE944c07C2395603',
      fromBlock: 5320498,
      isAlgebra: true,
      permitFailure: true,
    },
  },
  'beamswap-v3': {
    moonbeam: {
      factory: '0xd118fa707147c54387b738f54838ea5dd4196e71',
      fromBlock: 3579833,
    },
  },
  'bitblocks-finance-v3': {
    bsc: {
      factory: '0xa83f730fd076574f9ad6b54af653ab9e4743d3ac',
      fromBlock: 127693063,
    },
  },
  'bitswap-bb-v3': {
    bouncebit: {
      factory: '0x30a326d09E01d7960a0A2639c8F13362e6cd304A',
      fromBlock: 218667,
    },
  },
  'bitzy': {
    btnx: {
      factory: '0xa8C00286d8d37131c1d033dEeE2F754148932800',
      fromBlock: 186643,
      blacklistedOwners: ['0xADC57668ccDaebFb356A49c461A18dB59C122d9B'],
    },
  },
  'bladeswap-CL': {
    blast: {
      factory: '0xA87DbF5082Af26c9A6Ab2B854E378f704638CCa5',
      fromBlock: 4466565,
      isAlgebra: true,
      blacklistedTokens: ['0xD1FedD031b92f50a50c05E2C45aF1aDb4CEa82f4', '0xF8f2ab7C84CDB6CCaF1F699eB54Ba30C36B95d85'],
    },
  },
  'Blaster': {
    blast: {
      factory: '0x9792FaeA53Af241bCE57C7C8D6622d5DaAD0D4Fc',
      fromBlock: 693561,
    },
  },
  'blueprint': {
    ethereum: {
      factory: '0xe777c3da43ec554ec845649323215afaa34d6c23',
      fromBlock: 18692575,
    },
  },
  'bulbaswap-v3': {
    morph: {
      factory: '0xFf8578C2949148A6F19b7958aE86CAAb2779CDDD',
      fromBlock: 25159,
      onlyUseExistingCache: true,
      blacklistedTokens: [
        '0x6A9A65B84843F5fD4aC9a0471C4fc11AFfFBce4a',
        '0xe3C0FF176eF92FC225096C6d1788cCB818808b35',
        '0x950e7FB62398C3CcaBaBc0e3e0de3137fb0daCd2',
      ],
    },
  },
  'bullaexchange': {
    berachain: {
      factory: '0x79164EA9C1AA75d19DDFc71eBEAEA8092D1e71CE',
      fromBlock: 782756,
      isAlgebra: true,
    },
  },
  'butterxyz': {
    mantle: {
      factory: '0xEECa0a86431A7B42ca2Ee5F479832c3D4a4c2644',
      fromBlock: 22966090,
    },
  },
  'capricorn-monad': {
    monad: {
      factory: '0x6B5F564339DbAD6b780249827f2198a841FEB7F3',
      fromBlock: 36628679,
    },
  },
  'catalist-dex': {
    ace: {
      factory: '0xbe2fb231883840b9de5a0f43eb55b71253b0ce7b',
      fromBlock: 10,
    },
  },
  'chadfinance': {
    scroll: {
      factory: '0x0DF45d6e3BC41fd8e50d9e227215413053c003Ad',
      fromBlock: 5288937,
    },
  },
  'chronos-v2': {
    arbitrum: {
      factory: '0x4Db9D624F67E00dbF8ef7AE0e0e8eE54aF1dee49',
      fromBlock: 114041129,
    },
  },
  'clamm': {
    base: {
      factory: '0x51a744E9FEdb15842c3080d0937C99A365C6c358',
      fromBlock: 26899067,
      isAlgebra: true,
    },
  },
  'cleopatra-exchange': {
    mantle: {
      factory: '0xAAA32926fcE6bE95ea2c51cB4Fcb60836D320C42',
      fromBlock: 34710765,
    },
  },
  'corexswap': {
    core: {
      factory: '0x526190295AFB6b8736B14E4b42744FBd95203A3a',
      fromBlock: 14045524,
    },
  },
  'crescentswap': {
    arbitrum: {
      factory: '0x8219904A8683d06e38605276baCBf2D29aa764DD',
      fromBlock: 91137559,
    },
    base: {
      factory: '0x3539dA2AdB3f8311D203D334f25f7Bee604A5c50',
      fromBlock: 1979234,
    },
  },
  'crust-finance-v2': {
    mantle: {
      factory: '0xEaD128BDF9Cff441eF401Ec8D18a96b4A2d25252',
      fromBlock: 62692352,
    },
  },
  'currentx-v3': {
    megaeth: {
      factory: '0x09cF8A0b9e8C89bff6d1ACbe1467e8E335Bdd03E',
      fromBlock: 7357543,
    },
  },
  'cyberblast-v3': {
    blast: {
      factory: '0x57eF21959CF9536483bA6ddB10Ad73E2a06b85ff',
      fromBlock: 207530,
      permitFailure: true,
    },
  },
  'cypher-v4': {
    ethereum: {
      factory: '0xfb8Ed3485EfA29a0e4bed93351dD51B59fC4b0f0',
      fromBlock: 23739977,
      isAlgebra: true,
      customPools: true,
    },
  },
  'dackieswap': {
    base: {
      factory: '0x3D237AC6D2f425D2E890Cc99198818cc1FA48870',
      fromBlock: 2031627,
    },
    optimism: {
      factory: '0xc2BC7A73613B9bD5F373FE10B55C59a69F4D617B',
      fromBlock: 115172042,
    },
    arbitrum: {
      factory: '0xaEdc38bD52b0380b2Af4980948925734fD54FbF4',
      fromBlock: 180722131,
    },
    blast: {
      factory: '0xCFC8BfD74422472277fB5Bc4Ec8851d98Ecb2976',
      fromBlock: 8239180,
    },
    inevm: {
      factory: '0xf79A36F6f440392C63AD61252a64d5d3C43F860D',
      fromBlock: 291933,
    },
    mode: {
      factory: '0xc6f3966E5D08Ced98aC30f8B65BeAB5882Be54C7',
      fromBlock: 6102035,
    },
    xlayer: {
      factory: '0xc6f3966e5d08ced98ac30f8b65beab5882be54c7',
      fromBlock: 278971,
    },
    linea: {
      factory: '0xc6255ec7CDb11C890d02EBfE77825976457B2470',
      fromBlock: 8488016,
    },
    wc: {
      factory: '0xB9010964301326160173da694c0697a2FcE82F39',
      fromBlock: 4523073,
    },
    unichain: {
      factory: '0x507940c2469e6E3B33032F1d4FF8d123BDDe2f5C',
      fromBlock: 21155043,
    },
    ethereum: {
      factory: '0x1a4b306ba14d3fb8a49925675f8edb7ef607c422',
      fromBlock: 22866686,
    },
  },
  'dapdap-uniswap': {
    linea: {
      factory: '0x31FAfd4889FA1269F7a13A66eE0fB458f27D72A9',
      fromBlock: 25248,
    },
  },
  'datadex': {
    vana: {
      factory: '0xc2a0d530e57B1275fbce908031DA636f95EA1E38',
      fromBlock: 763744,
      blacklistedTokens: [
        '0xbd2d7c728b224961fdb25ccf2a67eb3c25f5ec52',
        '0x0238966c595619312c0422f02e1e64f37a06439d',
        '0x73bcbf86dea771b1d1e4669657e13399f359c44d',
        '0x2b61bdd5ae69b8a814965cdc21e40f2cba6cf251',
      ],
    },
  },
  'DerpDEX': {
    era: {
      factory: '0x52a1865eb6903bc777a02ae93159105015ca1517',
      fromBlock: 7790768,
      permitFailure: true,
    },
    base: {
      factory: '0xeddef4273518b137cdbcb3a7fa1c6a688303dfe2',
      fromBlock: 2753388,
    },
    op_bnb: {
      factory: '0xb91331Ea9539ee881e3A45191076c454E482dAc7',
      fromBlock: 3521514,
    },
  },
  'doveswap-v3': {
    polygon_zkevm: {
      factory: '0xde474db1fa59898bc91314328d29507acd0d593c',
      fromBlock: 99323,
    },
  },
  'dragonswap-v3': {
    klaytn: {
      factory: '0x7431A23897ecA6913D5c81666345D39F27d946A4',
      fromBlock: 145316715,
    },
  },
  'dtx-v3': {
    taiko: {
      factory: '0xfCA1AEf282A99390B62Ca8416a68F5747716260c',
      fromBlock: 105000,
    },
  },
  'echodex-v3': {
    linea: {
      factory: '0x559Fa53Be355835a038aC303A750E8788668636B',
      fromBlock: 120029,
    },
  },
  'eddyfinance-v3': {
    zeta: {
      factory: '0x67AA6B2b715937Edc1Eb4D3b7B5d5dCD1fd93E8C',
      fromBlock: 5478303,
    },
  },
  'electroswap-v3': {
    etn: {
      factory: '0xbF6Bcbe2be545135391777F3B4698be92E2EB8cA',
      fromBlock: 1242016,
    },
  },
  'enosys-dex-v3': {
    songbird: {
      factory: '0x416F1CcBc55033Ae0133DA96F9096Fe8c2c17E7d',
      fromBlock: 69857654,
    },
    flare: {
      factory: '0x17AA157AC8C54034381b840Cb8f6bf7Fc355f0de',
      fromBlock: 29925441,
    },
  },
  'equalizer-cl': {
    fantom: {
      factory: '0x7Ca1dCCFB4f49564b8f13E18a67747fd428F1C40',
      fromBlock: 100367164,
    },
    base: {
      factory: '0x7Ca1dCCFB4f49564b8f13E18a67747fd428F1C40',
      fromBlock: 23864326,
    },
    sonic: {
      factory: '0x7Ca1dCCFB4f49564b8f13E18a67747fd428F1C40',
      fromBlock: 548461,
    },
  },
  'etcswap-v3': {
    ethereumclassic: {
      factory: '0x2624E907BcC04f93C8f29d7C7149a8700Ceb8cDC',
      fromBlock: 19714286,
    },
  },
  'etherex-cl': {
    linea: {
      factory: '0xAe334f70A7FC44FCC2df9e6A37BC032497Cf80f1',
      fromBlock: 21293324,
    },
  },
  'fenix-finance': {
    blast: {
      factory: '0x7a44CD060afC1B6F4c80A2B9b37f4473E74E25Df',
      fromBlock: 1586090,
      isAlgebra: true,
    },
  },
  'fibonacci-dex': {
    formnetwork: {
      factory: '0xbd799BE84dd34B1242e1f7736A6441d6b1540e8b',
      fromBlock: 1,
      isAlgebra: true,
    },
  },
  'firefly': {
    manta: {
      factory: '0x8666EF9DC0cA5336147f1B11f2C4fC2ecA809B95',
      fromBlock: 1776716,
    },
  },
  'flow-swap-v3': {
    flow: {
      factory: '0xca6d7Bb03334bBf135902e1d919a5feccb461632',
      fromBlock: 42141486,
      blacklistedTokens: ['0x2c23fa3f22273194f7a046281861551996183e8d']
    },
  },
  'fluxion-network': {
    mantle: {
      factory: '0xF883162Ed9c7E8EF604214c964c678E40c9B737C',
      fromBlock: 87631866,
    },
  },
  'FomoSwap-V4': {
    tara: {
      factory: '0x10253594A832f967994b44f33411940533302ACb',
      fromBlock: 20173658,
      isAlgebra: true,
    },
  },
  'forge': {
    evmos: {
      factory: '0xf544365e7065966f190155F629cE0182fC68Eaa2',
      fromBlock: 12367456,
    },
  },
  'fpex': {
    flare: {
      factory: '0xb06df504137c3f393f0f089ebcad5ae7db592c6f',
      fromBlock: 44097841,
    },
  },
  'fusefi-v3': {
    fuse: {
      factory: '0xaD079548b3501C5F218c638A02aB18187F62b207',
      fromBlock: 27175571,
    },
  },
  'fusionx-v3': {
    mantle: {
      factory: '0x530d2766D1988CC1c000C8b7d00334c14B69AD71',
      fromBlock: 2646,
    },
  },
  'ginsengswap': {
    conflux: {
      factory: '0x62aa0294cb42aae39b7772313eadfa5d489146ec',
      fromBlock: 119633031,
    },
  },
  'glowswap-io': {
    bsquared: {
      factory: '0x02eAFbE9dE030f69aF02B7D3F2f69B28016f3C83',
      fromBlock: 1,
      blacklistedTokens: [ADDRESSES.bsquared.UBTC],
    },
  },
  'glyph-v4': {
    deadFrom: '2026-09-11',
    hallmarks: [['2026-09-11', 'Glyph Core DEX no longer maintained']],
    core: {
      factory: '0x74EfE55beA4988e7D92D03EFd8ddB8BF8b7bD597',
      fromBlock: 15770796,
      isAlgebra: true,
    },
  },
  'goatswap-v3': {
    goat: {
      factory: '0x3D9c7F529005017aFD0a7fc2CF97D0baF72C5418',
      fromBlock: 108410,
    },
  },
  'goldstation-dex-v3': {
    avax: {
      factory: '0xF72f4652785a5186EDF7b93a9cfd246FeFc0ef5c',
      fromBlock: 52760680,
    },
  },
  'h2-v3': {
    cronos_zkevm: {
      factory: '0x301cbe34dd38Cf69295Bf2698DC9be3B9EECEdFa',
      fromBlock: 79,
    },
  },
  'hardswap': {
    kava: {
      factory: '0xD6E4170C9097A5B5C85E8A39111bF37E47C90076',
      fromBlock: 14523198,
    },
  },
  'henjin': {
    taiko: {
      factory: '0x42B08e7a9211482d3643a126a7dF1895448d3509',
      fromBlock: 400,
      isAlgebra: true,
    },
    base: {
      factory: '0x4963818c35d5793D771bf8091c750b5A71eD101b',
      fromBlock: 24813689,
      isAlgebra: true,
    },
  },
  'hercules-v3': {
    metis: {
      factory: '0xC5BfA92f27dF36d268422EE314a1387bB5ffB06A',
      fromBlock: 8836412,
      isAlgebra: true,
    },
  },
  'hiveswap-v3': {
    map: {
      factory: '0xFF53fAdeA915cac79b55D912fd373545B890f93B',
      fromBlock: 25678,
    },
  },
  'holdstation-swap': {
    era: {
      factory: '0x1153D1d27A558471eF051c5D2D075d7D07B84A07',
      fromBlock: 31199635,
      permitFailure: true,
    },
    berachain: {
      factory: '0xCaca5910586473646F294d8FA5530cA9E8E3fc38',
      fromBlock: 782955,
      permitFailure: true,
    },
  },
  'honeypop': {
    scroll: {
      factory: '0x1d25AF2b0992bf227b350860Ea80Bad47382CAf6',
      fromBlock: 14223999,
    },
  },
  'horiza': {
    arbitrum: {
      factory: '0x5b1C257B88537d1Ce2AF55a1760336288CcD28B6',
      fromBlock: 130373860,
    },
  },
  'hx-finance': {
    hyperliquid: {
      factory: '0x41ba59415eC75AC4242dd157F2a7A282F1e75652',
      fromBlock: 8953647,
      isAlgebra: true,
    },
  },
  'hybra-v3': {
    hyperliquid: {
      factory: '0x2dC0Ec0F0db8bAF250eCccF268D7dFbF59346E5E',
      fromBlock: 6523521,
      permitFailure: true,
    },
    robinhood: {
      factory: '0xCeFc5Da47d766Fb6b48Da92D75d66b3264593d0f', 
      fromBlock: 58245132
    },
  },
  'hydrex': {
    base: {
      factory: '0x36077D39cdC65E1e3FB65810430E5b2c4D5fA29E',
      fromBlock: 31648963,
      isAlgebra: true,
      blacklistedTokens: [
        '0x8d9a525463e6891bca541828ddd5c9551d8d6697',
        '0x995bb7f2fc1c628f029baf04204b7b6ab6667271',
        '0x893ade07ce949d9686267898a31fb9660c264276',
        '0xd02f50e1017f493ffffa70c8fcf09e349e11d6c9', // DGLD token hacked on 2026-02-23 (caused tvl to spike): https://basescan.org/address/0x9bC08c9afa50475AB7B68E734fbf6fFb9bdEd6F9
      ],
    },
  },
  'hypercat': {
    hyperliquid: {
      factory: '0x1d9DcF8238daf2E078FF639a5Ded6b518BF3E585',
      fromBlock: 4548782,
      isAlgebra: true,
    },
  },
  'hypertrade-v3': {
    hyperliquid: {
      factory: '0x1Cd8363DfAdA19911f745BA984fce02b42c943bF',
      fromBlock: 20255136,
      permitFailure: true, // pools with hyperliquid pseudo-token addresses (0x333..., 0xccc...) revert balanceOf
    },
  },
  'hyperswap-v3': {
    methodology: 'Counts the token balances held by every HyperSwap V3 concentrated-liquidity pool on Hyperliquid. Pools are discovered from PoolCreated events emitted by the HyperSwap V3 factory',
    hyperliquid: {
      factory: '0xB1c0fa0B789320044A6F623cFe5eBda9562602E3',
      fromBlock: 15337,
    },
  },
  'icecreamswap-v3': {
    core: {
      factory: '0xa8a3AAD4f592b7f30d6514ee9A863A4cEFF6531D',
      fromBlock: 9212906,
    },
  },
  'infdex': {
    merlin: {
      factory: '0x6701E10b02F4131003510f95419F4EeA59484007',
      fromBlock: 12099773,
    },
  },
  'iswap-tech': {
    btr: {
      factory: '0xad2449234455e0992e1423411df0f8b6fed1feae',
      fromBlock: 1370065,
    },
  },
  'jaine': {
    '0g': {
      factory: '0x9bdcA5798E52e592A08e3b34d3F18EeF76Af7ef4',
      fromBlock: 5938512,
    },
  },
  'katana-v3': {
    ronin: {
      factory: '0x1f0b70d9a137e3caef0ceacd312bc5f81da0cc0c',
      fromBlock: 40105252,
    },
  },
  'kayak-uni-v3': {
    scroll: {
      factory: '0x359d8BC3c4C70b8b73cf911aA5EfEC004146b663',
      fromBlock: 8564317,
    },
  },
  'keller-v3': {
    scroll: {
      factory: '0x952aC46B2586737df679e836d9B980E43E12B2d8',
      fromBlock: 4627488,
    },
  },
  'kim-v4': {
    mode: {
      factory: '0xB5F00c2C5f8821155D8ed27E31932CFD9DB3C5D5',
      fromBlock: 4823915,
      isAlgebra: true,
    },
    base: {
      factory: '0x2F0d41f94d5D1550b79A83D2fe85C82d68c5a3ca',
      fromBlock: 15395969,
      isAlgebra: true,
    },
  },
  'kittenswap-cl': {
    hyperliquid: {
      factory: '0x2E08F5Ff603E4343864B14599CAeDb19918BDCaF',
      fromBlock: 2033100,
      eventAbi: 'event PoolCreated(address indexed token0, address indexed token1, int24 indexed tickSpacing, address pool)',
      topics: ['0xab0d57f0df537bb25e80245ef7748fa62353808c54d6e528a9dd20887aed9ac2'],
    },
  },
  'kittypunch-v3': {
    flow: {
      factory: '0xf331959366032a634c7cAcF5852fE01ffdB84Af0',
      fromBlock: 23492663,
      blacklistedTokens: [],
    },
  },
  'kittypunch-kona-v3': {
    abstract: {
      factory: '0xfeD3612D6865ca46F080f19fc34AA8Cac0C92cF6',
      fromBlock: 64955000,
    },
  },
  'kodiak-v3': {
    berachain: {
      factory: '0xD84CBf0B02636E7f53dB9E5e45A616E05d710990',
      fromBlock: 12314,
      permitFailure: true,
      blacklistedOwners: ['0x24619368bad314d1635a54027c5231b9b83c4a7e', '0xe9703de93406cc31441a57ce5d08272ed545d32b'],
    },
  },
  'krown-dex': {
    krown: {
      factory: '0x10ba7a9b45267caf016028cd398e68a19632bed2',
      fromBlock: 50555,
    },
  },
  'kuraswap-cl': {
    sei: {
      factory: '0xd0c54c480fD00DDa4DF1BbE041A6881f2F09111e',
      fromBlock: 161233336,
    },
  },
  'laminar': {
    hyperliquid: {
      factory: '0x40059A6F242C3de0E639693973004921B04D96AD',
      fromBlock: 592235,
      blacklistedTokens: [
        '0x1d25eeeee9b61fe86cff35b0855a0c5ac20a5feb',
        '0x0000000000000000000000000000000000000001', // a pool was created against the ecrecover precompile, balanceOf reverts
      ],
      permitFailure: true,
    },
  },
  'liberty-swap': {
    start: '2026-05-25',
    pulse: {
      factory: '0x796fcbDC956b85797EFe21145Aa97599B7FB36a6',
      fromBlock: 26620000,
    },
  },
  'linehub-v3': {
    linea: {
      factory: '0x6c379d538f2f7cb642851e154a8e572d63238df4',
      fromBlock: 407280,
    },
  },
  'litxswap': {
    pulse: {
      factory: '0x24398b6ea5434339934D999E431807B1C157b4Fd',
      fromBlock: 17449439,
      isAlgebra: true,
    },
    bsc: {
      factory: '0xbbc7f5605c9cb341d9c41e46ae6ceb30511bdfcf',
      fromBlock: 29291639,
      isAlgebra: true,
    },
  },
  'lolpad': {
    scroll: {
      factory: '0x54E3c605f52B6f297fca5afFC6B9a221fFd65ec2',
      fromBlock: 4204651,
    },
  },
  'lotusdex-v3': {
    mantra: {
      factory: '0xf091964417222474f1835B1bF096995d66303d96',
      fromBlock: 9868586,
    },
  },
  'maia-dao-uni': {
    metis: {
      factory: '0xf5fd18Cd5325904cC7141cB9Daca1F2F964B9927',
      fromBlock: 5212263,
    },
  },
  'mauve': {
    ethereum: {
      factory: '0x0569168709a869e7f4Ba142c49BFF7faA14f76C8',
      fromBlock: 18047375,
    },
  },
  'metavault-v3': {
    linea: {
      factory: '0x9367c561915f9D062aFE3b57B18e30dEC62b8488',
      fromBlock: 652486,
    },
    scroll: {
      factory: '0x9367c561915f9D062aFE3b57B18e30dEC62b8488',
      fromBlock: 77008,
      blacklistedTokens: [ADDRESSES.linea.WETH],
    },
  },
  'methlab-xyz': {
    mantle: {
      factory: '0x8f140Fc3e9211b8DC2fC1D7eE3292F6817C5dD5D',
      fromBlock: 59915640,
    },
  },
  'mimoswap-v3': {
    iotex: {
      factory: '0xF36788bF206f75F29f99Aa9d418fD8164b3B8198',
      fromBlock: 27707694,
      blacklistedTokens: ['0x95cb18889b968ababb9104f30af5b310bd007fd8'],
    },
  },
  'mintswap-finance-v3': {
    mint: {
      factory: '0x1f88BB455E02646224A0a65f3eb4B2FCb4fb8e49',
      fromBlock: 1025232,
    },
  },
  'mm-finance-arbitrum-v3': {
    arbitrum: {
      factory: '0x947bc57CEFDd22420C9a6d61387FE4D4cf8A090d',
      fromBlock: 72404739,
    },
  },
  'moai-fi-v3': {
    xrplevm: {
      factory: '0x678100B9095848FCD4AE6C79A7D29c11815D07fe',
      fromBlock: 1,
    },
  },
  'monday-trade-spot': {
    monad: {
      factory: '0xc1e98d0a2a58fb8abd10ccc30a58efff4080aa21',
      fromBlock: 35093818,
      permitFailure: true,
    },
  },
  'monocerus': {
    avax: {
      factory: '0x8d312c2B300239B84c304B5af5A3D00cBF0803F6',
      fromBlock: 31524862,
    },
    manta: {
      factory: '0x481F4b658d1447A9559B220640Fb79C2B993032A',
      fromBlock: 743017,
    },
  },
  'monoswap-v3': {
    blast: {
      factory: '0x48d0F09710794313f33619c95147F34458BF7C3b',
      fromBlock: 172327,
    },
  },
  'moraswap-v3': {
    neon_evm: {
      factory: '0x58122246F7e33669cde3486Dd72f95c2e886E375',
      fromBlock: 237396579,
      isAlgebra: false,
    },
  },
  'MorFi': {
    morph: {
      factory: '0x1be404c921ef85537233ef2be251a27583072861',
      fromBlock: 166014,
      isAlgebra: true,
    },
  },
  'mori': {
    tomochain: {
      factory: '0xD1A76A4F4ff2AD3f899438Ea0e919049fC0a21BF',
      fromBlock: 74340484,
    },
  },
  'morpheus': {
    start: '2026-08-13',
    methodology: 'Counts tokens locked in Algebra Integral concentrated liquidity pools created by the Morpheus factory on Robinhood Chain and BSC.',
    robinhood: {
      factory: '0x10253594A832f967994b44f33411940533302ACb',
      fromBlock: 35371149,
      isAlgebra: true,
    },
    bsc: {
      factory: '0x2D071bA94C32A8a9bA594771EbF628b2b48b4389',
      fromBlock: 131415661,
      isAlgebra: true,
    },
  },
  'naka-dex': {
    naka: {
      factory: '0xf6632D6fF6fc71DAf1fA96AbAd1bC269bD507dF8',
      fromBlock: 49370,
      sumChunkSize: 50,
    },
  },
  'nest-platform': {
    hyperliquid: {
      factory: '0xF77Bd082c627aA54591cF2f2EaA811fd1AB3b1F3',
      fromBlock: 17877130,
      isAlgebra: true,
      blacklistedTokens: ['0x9d0e8f5b25384c7310cb8c6ae32c8fbeb645d083'],
      blacklistedOwners: ['0xbAd2fB864FBD3f8b9bCC81512D7C8Ee1Aa0a8D6C'],
    },
  },
  'nile-exchange': {
    linea: {
      factory: '0xAAA32926fcE6bE95ea2c51cB4Fcb60836D320C42',
      fromBlock: 1768897,
    },
  },
  'novaswap': {
    zklink: {
      factory: '0xf8D35842f37800E349A993503372fb9E2CBb7E3d',
      fromBlock: 1676253,
    },
  },
  'novaswap-v2': {
    zklink: {
      factory: '0x9f94c91b178F5bc9fCcA3e5428b09A3d01CE5AC6',
      fromBlock: 3416798,
    },
  },
  'nuri-exchange': {
    scroll: {
      factory: '0xAAA32926fcE6bE95ea2c51cB4Fcb60836D320C42',
      fromBlock: 5300905,
    },
  },
  'ocelex': {
    zircuit: {
      factory: '0x03057ae6294292b299a1863420edD65e0197AFEf',
      fromBlock: 3709368,
      isAlgebra: true,
    },
  },
  'octoswap-cl': {
    monad: {
      factory: '0x30Db57A29ACf3641dfc3885AF2e5f1F5A408D9CB',
      fromBlock: 33818287,
      permitFailure: true,
    },
  },
  'omni-exchange': {
    bsc: {
      factory: '0xd6Ab0566e7E60B67c50AC73ddFf4e3DdcB829EC2',
      fromBlock: 54053000,
    },
    arbitrum: {
      factory: '0xd6Ab0566e7E60B67c50AC73ddFf4e3DdcB829EC2',
      fromBlock: 357770000,
    },
    avax: {
      factory: '0xd6Ab0566e7E60B67c50AC73ddFf4e3DdcB829EC2',
      fromBlock: 65460000,
    },
    base: {
      factory: '0xd6Ab0566e7E60B67c50AC73ddFf4e3DdcB829EC2',
      fromBlock: 32873000,
    },
    optimism: {
      factory: '0xd6Ab0566e7E60B67c50AC73ddFf4e3DdcB829EC2',
      fromBlock: 138469000,
    },
    sonic: {
      factory: '0xd6Ab0566e7E60B67c50AC73ddFf4e3DdcB829EC2',
      fromBlock: 38533000,
    },
    plasma: {
      factory: '0xd6Ab0566e7E60B67c50AC73ddFf4e3DdcB829EC2',
      fromBlock: 2531200,
    },
  },
  'pacificswap-v3': {
    manta: {
      factory: '0x0420ec530da3becaac33b0e8702756195cd847fe',
      fromBlock: 247429,
    },
  },
  'pangolin-v3': {
    avax: {
      factory: '0x1128F23D0bc0A8396E9FBC3c0c68f5EA228B8256',
      fromBlock: 59708285,
    },
    monad: {
      factory: '0x44805F92db5bB31B54632A55fc4b2B7E885B0e0e',
      fromBlock: 37771314,
    },
  },
  'panko': {
    taiko: {
      factory: '0x99960D7076297a1E0C86f3cc60FfA5d6f2B507B5',
      fromBlock: 433329,
    },
  },
  'parity-dex-cl': {
    monad: {
      factory: '0x2A6CE23C5017aF1b07B9c4E4014442aDE18Bd404',
      fromBlock: 54650081,
    },
  },
  'pegasys-v3': {
    rollux: {
      factory: '0xeAa20BEA58979386A7d37BAeb4C1522892c74640',
      fromBlock: 87430,
    },
  },
  'pepu-v3': {
    pepu: {
      factory: '0x5984B8BF2d4dB9C0aCB1d7924762e4474D80C807',
      fromBlock: 20,
      blacklistedTokens: ['0x411caba7dd4c4653ebd5fbba4406855859e21485'],
    },
  },
  'pharaoh-exchange': {
    avax: {
      factory: '0xAAA32926fcE6bE95ea2c51cB4Fcb60836D320C42',
      fromBlock: 38764597,
    },
  },
  'pharaoh-exchange-v3': {
    avax: {
      factory: '0xAE6E5c62328ade73ceefD42228528b70c8157D0d',
      fromBlock: 68700645,
    },
  },
  'pinot-v3': {
    monad: {
      factory: '0x7716F310d62Aee3d009fd94067c627fe7E2f2aA9',
      fromBlock: 36151690,
    },
  },
  'piperx-v3': {
    sty: {
      factory: '0xb8c21e89983B5EcCD841846eA294c4c8a89718f1',
      fromBlock: 1,
    },
  },
  'prjx': {
    hyperliquid: {
      factory: '0xff7b3e8c00e57ea31477c32a5b52a58eea47b072',
      fromBlock: 7876741,
      permitFailure: true,
    },
  },
  'quickswap-v3': {
    polygon: {
      factory: '0x411b0facc3489691f28ad58c47006af5e3ab3a28',
      fromBlock: 32610688,
      isAlgebra: true,
      permitFailure: true,
    },
    dogechain: { tvl: () => ({}) },
    polygon_zkevm: {
      factory: '0x4B9f4d2435Ef65559567e5DbFC1BbB37abC43B57',
      fromBlock: 300,
      isAlgebra: true,
    },
    manta: {
      factory: '0x56c2162254b0E4417288786eE402c2B41d4e181e',
      fromBlock: 357492,
    },
    astrzk: {
      factory: '0x56c2162254b0E4417288786eE402c2B41d4e181e',
      fromBlock: 93668,
    },
    imx: {
      factory: '0x56c2162254b0E4417288786eE402c2B41d4e181e',
      fromBlock: 356091,
    },
    xlayer: {
      factory: '0xd2480162aa7f02ead7bf4c127465446150d58452',
      fromBlock: 277686,
      isAlgebra: true,
    },
    soneium: { tvl: () => ({}) },
  },
  'rabbitswap-v3': {
    tomochain: {
      factory: '0x1F09b50e8cbAed8A157fEe28716d13AfE36A77E7',
      fromBlock: 86787787,
      isAlgebra: false,
    },
  },
  'ramses-cl': {
    arbitrum: {
      factory: '0xaa2cd7477c451e703f3b9ba5663334914763edf8',
      fromBlock: 90593047,
    },
  },
  'ramses-cl-v2': {
    hyperliquid: {
      factory: '0x07E60782535752be279929e2DFfDd136Db2e6b45',
      fromBlock: 18149975,
    },
    polygon: {
      factory: '0x2Bef16A0081565E72100D73CBe19B1Bd2d802380',
      fromBlock: 82177771,
    },
    arbitrum: {
      factory: '0xd0019e86edB35E1fedaaB03aED5c3c60f115d28b',
      fromBlock: 420275312,
    },
    robinhood: {
      factory: '0xE0c4ceb92d08CA985bB70fe0a22fEb121A9854A8',
      fromBlock: 15761673,
    },
    elysium: {
      factory: '0x29cd8852FF040CfE74fb20277A121eD1293AFb41',
      fromBlock: 61399,
    }
  },
  'reservoir-tools-v3': {
    abstract: {
      factory: '0xA1160e73B63F322ae88cC2d8E700833e71D0b2a1',
      fromBlock: 1,
    },
    zero_network: {
      factory: '0xA1160e73B63F322ae88cC2d8E700833e71D0b2a1',
      fromBlock: 1,
    },
    redstone: {
      factory: '0xece75613Aa9b1680f0421E5B2eF376DF68aa83Bb',
      fromBlock: 1,
    },
  },
  'retro': {
    polygon: {
      factory: '0x91e1B99072f238352f59e58de875691e20Dc19c1',
      fromBlock: 43939793,
    },
  },
  'rocketswap-anubis-v3': {
    methodology: 'TVL is the value of tokens held in RocketSwap V3 liquidity pools on Anubis.',
    anubi: { factory: '0xbf1b0e9878e782c799010454c1A65ACd334f666F', fromBlock: 16113175 },
  },
  'satsuma': {
    citrea: {
      factory: '0x10253594A832f967994b44f33411940533302ACb',
      fromBlock: 100000,
      isAlgebra: true,
    },
  },
  'saucerswap-v2': {
    hedera: {
      factory: '0x00000000000000000000000000000000003c3951',
      fromBlock: 55651154,
      permitFailure: true,
    },
  },
  'scribe-v4': {
    scroll: {
      factory: '0xDc62aCDF75cc7EA4D93C69B2866d9642E79d5e2e',
      fromBlock: 7680915,
      isAlgebra: true,
    },
  },
  'secta-v3': {
    linea: {
      factory: '0x9BD425a416A276C72a13c13bBd8145272680Cf07',
      fromBlock: 2388856,
    },
  },
  'settlex-v3': {
    stable: {
      factory: '0x202bEE65B164aEcBb6A2318438bf46bEF14E1072',
      fromBlock: 2779227,
    },
  },
  'shadow-cl': {
    sonic: {
      factory: '0xcD2d0637c94fe77C2896BbCBB174cefFb08DE6d7',
      fromBlock: 1705910,
    },
  },
  'shapeswap-v3': {
    shape: {
      factory: '0xeCf9288395797Da137f663a7DD0F0CDF918776F8',
      fromBlock: 6022152,
    },
  },
  'sheepdex': {
    bsc: {
      factory: '0x571521f8c16f3c4ed5f2490f19187ba7a5a3cbdf',
      fromBlock: 11640600,
    },
  },
  'shibaswap-v2': {
    ethereum: {
      factory: '0xD9CE49caf7299DaF18ffFcB2b84a44fD33412509',
      fromBlock: 21036458,
    },
    shibarium: {
      factory: '0x2996B636663ddeBaE28742368ed47b57539C9600',
      fromBlock: 7518119,
    },
  },
  'silverswap': {
    sonic: {
      factory: '0xb860200BD68dc39cEAfd6ebb82883f189f4CdA76',
      fromBlock: 186117,
      isAlgebra: true,
    },
    nibiru: {
      factory: '0xb860200BD68dc39cEAfd6ebb82883f189f4CdA76',
      fromBlock: 19674297,
      isAlgebra: true,
    },
  },
  'simitci-v3': {
    bitci: {
      factory: '0x53261c4f95187c8B79F0836da59334B267aFef60',
      fromBlock: 8680779,
    },
  },
  'skullswap-v3': {
    fantom: {
      factory: '0x39eae0e8e8a733bcc1165a1e538a98fe8c46e183',
      fromBlock: 56614737,
      isAlgebra: true,
    },
  },
  'smbswap-v3': {
    bsc: {
      factory: '0xa9b5d4eac94cb98117abdcc0ecbd7731960f91d9',
      fromBlock: 27043748,
      isAlgebra: false,
    },
  },
  'sonex': {
    soneium: {
      factory: '0x3E4ff8662820E3dec3DACDb66ef1FFad5Dc5Ab83',
      fromBlock: 1,
    },
  },
  'sonusexchange-cl': {
    soneium: {
      factory: '0x253240C98b2eeEF1bD3D5939A882ED9BD75216d1',
      fromBlock: 1696007,
    },
  },
  'sparkdex-v3': {
    flare: {
      factory: '0xb3fB4f96175f6f9D716c17744e5A6d4BA9da8176',
      fromBlock: 26046709,
    },
  },
  'sparkdex-v3-1': {
    flare: {
      factory: '0x8A2578d23d4C532cC9A98FaD91C0523f5efDE652',
      fromBlock: 30717263,
    },
  },
  'sparkdex-v4': {
    flare: {
      factory: '0x805488DaA81c1b9e7C5cE3f1DCeA28F21448EC6A',
      fromBlock: 54459760,
      isAlgebra: true,
    },
  },
  'spiritswap-v3': {
    fantom: {
      factory: '0xb860200bd68dc39ceafd6ebb82883f189f4cda76',
      fromBlock: 78654346,
      isAlgebra: true,
    },
  },
  'spookyswap-v3': {
    fantom: {
      factory: '0x7928a2c48754501f3a8064765ECaE541daE5c3E6',
      fromBlock: 70992836,
      blacklistedTokens: ['0x6e5e3ce13e2c7d4de000f93c4909164d0aa59f0b'],
    },
    bittorrent: {
      factory: '0xE12b00681dD2e90f51d9Edf55CE1A7D171338165',
      fromBlock: 26441276,
    },
    sonic: {
      factory: '0x3D91B700252e0E3eE7805d12e048a988Ab69C8ad',
      fromBlock: 286535,
    },
  },
  'SquadSwap-v3': {
    bsc: {
      factory: '0x009c4ef7C0e0Dd6bd1ea28417c01Ea16341367c3',
      fromBlock: 34184408,
    },
    base: {
      factory: '0xa1288b64F2378276d0Cc56F08397F70BecF7c0EA',
      fromBlock: 19730499,
    },
    blast: {
      factory: '0x6Ea64BDCa26F69fdeF36C1137A0eAe5Bf434e8fd',
      fromBlock: 5644236,
    },
    arbitrum: {
      factory: '0x0558921f7C0f32274BB957D5e8BF873CE1c0c671',
      fromBlock: 253170358,
    },
    polygon: {
      factory: '0x633Faf3DAc3677b51ea7A53a81b79AEe944714dc',
      fromBlock: 61864971,
    },
    optimism: {
      factory: '0xa1288b64F2378276d0Cc56F08397F70BecF7c0EA',
      fromBlock: 125326692,
    },
  },
  'SquadSwap-WOW': {
    bsc: {
      factory: '0x10d8612D9D8269e322AB551C18a307cB4D6BC07B',
      fromBlock: 46190543,
    },
  },
  'stellaswap-v3': {
    moonbeam: {
      factory: '0xabe1655110112d0e45ef91e94f8d757e4ddba59c',
      fromBlock: 2649801,
      isAlgebra: true,
      permitFailure: true,
    },
  },
  'stellaswap-v4': {
    moonbeam: {
      factory: '0x90dD87C994959A36d725bB98F9008B0b3C3504A0',
      fromBlock: 9521226,
      isAlgebra: true,
      permitFailure: true,
    },
  },
  'storyhunt-v3': {
    sty: {
      factory: '0xa111dDbE973094F949D78Ad755cd560F8737B7e2',
      fromBlock: 1,
      blacklistedTokens: ['0x5fbdb2315678afecb367f032d93f642f64180aa3', '0xe7f1725e7734ce288f8367e1bb143e90bb3f0512'],
    },
  },
  'supswap-v3': {
    mode: {
      factory: '0xa0b018Fe0d00ed075fb9b0eEe26d25cf72e1F693',
      fromBlock: 3061677,
    },
  },
  'surgedefi': {
    xrplevm: {
      factory: '0x05655ae2c8f310387B85DCB3785b8756F1759d86',
      fromBlock: 123251,
    },
  },
  'swap-taiko': {
    taiko: {
      factory: '0x826D713e30f0bF09Dd3219494A508E6B30327d4f',
      fromBlock: 3222506,
    },
  },
  'swapbased-cl': {
    base: {
      hallmarks: [
        ['2024-05-06', 'change contracts'],
      ],
      factory: '0xb5620F90e803C7F957A9EF351B8DB3C746021BEa',
      fromBlock: 13766585,
    },
  },
  'swapblast-v3': {
    blast: {
      factory: '0x3e1402b653f219D0840A44CBF7FD8F193C2a348A',
      fromBlock: 598283,
    },
  },
  'swapmode-v3': {
    mode: {
      factory: '0x6E36FC34eA123044F278d3a9F3819027B21c9c32',
      fromBlock: 5005167,
    },
  },
  'swapr-v3': {
    xdai: {
      factory: '0xa0864cca6e114013ab0e27cbd5b6f4c8947da766',
      fromBlock: 30096640,
      isAlgebra: true,
    },
  },
  'SwapX-algebra': {
    sonic: {
      factory: '0x8121a3F8c4176E9765deEa0B95FA2BDfD3016794',
      fromBlock: 1440914,
      isAlgebra: true,
    },
  },
  'swyrl-cl': {
    monad: {
      factory: '0x02a898F85a6984213Ac6d2577ff3406394172abf',
      fromBlock: 34623300,
    },
  },
  'synthswap-v3': {
    base: {
      factory: '0xa37359e63d1aa44c0acb2a4605d3b45785c97ee3',
      fromBlock: 2095251,
      isAlgebra: true,
    },
  },
  'taraswap': {
    tara: {
      factory: '0x5EFAc029721023DD6859AFc8300d536a2d6d4c82',
      fromBlock: 10674828,
    },
  },
  'tealswap-v3': {
    oas: {
      factory: '0xe3fc2cB6E8c2671816D15B556B47375Afb2C29bD',
      fromBlock: 2445228,
    },
  },
  'tsunami-v3': {
    ink: {
      factory: '0xD8B0826150B7686D1F56d6F10E31E58e1BCF1193',
      fromBlock: 39943040,
      permitFailure: true,
    },
  },
  'krokoswap-v3': {
    kasplex: {
      factory: '0x0dfb1Bb755d872EA1fa4d95E4ad0c2E6317Ce9B9',
      fromBlock: 14294547,
    },
  },
  'tesseractworld': {
    ace: {
      factory: '0x699cf93f5dec3a3e314f0a31c1f885fb11b983c3',
      fromBlock: 197972,
    },
  },
  'thena-v3': {
    bsc: {
      factory: '0x306F06C147f064A010530292A1EB6737c3e378e4',
      fromBlock: 26030310,
      isAlgebra: true,
      blacklistedTokens: [
        '0x39e3ca118ddfea3edc426b306b87f43da3251b4a',
        ADDRESSES.arbitrum.USDplus,
        '0x5335e87930b410b8c5bb4d43c3360aca15ec0c8c',
      ],
    },
  },
  'Thick': {
    fantom: {
      factory: '0xE6dA85feb3B4E0d6AEd95c41a125fba859bB9d24',
      fromBlock: 70309749,
    },
    arbitrum: {
      factory: '0xE6dA85feb3B4E0d6AEd95c41a125fba859bB9d24',
      fromBlock: 148243463,
    },
    base: {
      factory: '0xE6dA85feb3B4E0d6AEd95c41a125fba859bB9d24',
      fromBlock: 6314325,
    },
    sonic: {
      factory: '0xE6dA85feb3B4E0d6AEd95c41a125fba859bB9d24',
      fromBlock: 444927,
    },
  },
  'throne-v3': {
    base: {
      factory: '0xe8839bf8175812691c6578c0fc80e721bc3e00fb',
      fromBlock: 2146977,
    },
  },
  'thruster-fi': {
    blast: {
      factory: '0x71b08f13B3c3aF35aAdEb3949AFEb1ded1016127',
      fromBlock: 157106,
    },
  },
  'trebleswap': {
    base: {
      factory: '0xAC900f12fB25d514e3ccFE8572B153A9991cA4e7',
      fromBlock: 25118568,
      isAlgebra: true,
    },
  },
  'trebleswap-v2': {
    base: {
      factory: '0x6e606Cf94A4DDc01aEed2Fce16d1b4f5B33e0A31',
      fromBlock: 39029383,
      isAlgebra: true,
    },
  },
  'ubeswap-v3': {
    celo: {
      factory: '0x67FEa58D5a5a4162cED847E13c2c81c73bf8aeC4',
      fromBlock: 25639915,
    },
  },
  'unchain-x': {
    bsc: {
      factory: '0x82fA7b2Ce2A76C7888A9D3B0a81E0b2ecfd8d40c',
      fromBlock: 41176898,
    },
  },
  'universal-swaps': {
    lukso: {
      factory: '0x8130c332dddf8964b08eab86aad3999017436a6e',
      fromBlock: 1939261,
    },
  },
  'vanillaswap-v3': {
    defichain_evm: {
      factory: '0x9C444DD15Fb0Ac0bA8E9fbB9dA7b9015F43b4Dc1',
      fromBlock: 147204,
    },
  },
  'vapordex-v2': {
    avax: {
      factory: '0x62B672E531f8c11391019F6fba0b8B6143504169',
      fromBlock: 36560289,
    },
    telos: {
      factory: '0x62B672E531f8c11391019F6fba0b8B6143504169',
      fromBlock: 312329030,
    },
    apechain: {
      factory: '0x62B672E531f8c11391019F6fba0b8B6143504169',
      fromBlock: 2671998,
    },
  },
  'voltage-v4': {
    fuse: {
      factory: '0xccEdb990abBf0606Cf47e7C6A26e419931c7dc1F',
      fromBlock: 32498119,
      isAlgebra: true,
    },
  },
  'vvs-v3': {
    cronos: {
      factory: '0x40aB11c64E9fF5368F09343Ac860dAfA34e14C35',
      fromBlock: 10292950,
    },
  },
  'w-dex': {
    polygon: {
      factory: '0x215fDE4B415B9Ce21DEE6CAcEfc27Aa92441C4AA',
      fromBlock: 65913036,
      isAlgebra: true,
    },
  },
  'warpgate': {
    imx: {
      factory: '0x464Ea59a3AA5Ea35e961Ff8aA4CCC7183eAA197e',
      fromBlock: 2863799,
    },
  },
  'wasabee': {
    berachain: {
      factory: '0x7d53327D78EFD0b463bd8d7dc938C52402323b95',
      fromBlock: 786501,
      isAlgebra: true,
    },
  },
  'wemix-v3': {
    wemix: {
      factory: '0x8EFf28B531B731814e4E4fFfa0F7Bd0FC50f370F',
      fromBlock: 33104424,
    },
  },
  'capybara-v3': {
    klaytn: {
      factory: '0xC4C8310080F209629EC4c349cb2A3c6720e1176D',
      fromBlock: 172328824,
    },
  },
  'winnieswap': {
    berachain: {
      factory: '0x76fD9D07d5e4D889CAbED96884F15f7ebdcd6B63',
      fromBlock: 2500000,
    },
  },
  'xflows': {
    wan: {
      factory: '0xEB3e557f6FdcaBa8dC98BDA833E017866Fc168cb',
      fromBlock: 33432686,
      blacklistedTokens: ['0xd907b5d927e70aa431fd6a79f91133596414c8a2', '0xc75180d1b5498d8b998dfc2d30e819ca39c6e7d9'],
      permitFailure: true,
    },
  },
  'xspswap-v3': {
    xdc: {
      factory: '0x30F317A9EC0f0D06d5de0f8D248Ec3506b7E4a8A',
      fromBlock: 59782067,
      permitFailure: true,
    },
  },
  'xtrade': { xlayer: { factory: '0x612D9EA08be59479B112D8d400C7F0A2E4aD4172', fromBlock: 813172, isAlgebra: true, }, },
  'sheriff-v3': { robinhood: { factory: '0x21Fd9aB06cc927E66013e89b045c26b3eDE7bB20', fromBlock: 1, isAlgebra: true, }, },
  'rayls-dex': { rls: { factory: '0x3f912b39A89708Db8E10205421d3726e2DF4984D', fromBlock: 946546, isAlgebra: true, }, },
  'zebra-v2': {
    scroll: {
      factory: '0x96a7F53f7636c93735bf85dE416A4Ace94B56Bd9',
      fromBlock: 810032,
    },
  },
  'kayen-v3': {
    chz: {
      factory: '0x4bC8BDF50843Cc503E196Be4A9560134d358bb3C',
      fromBlock: 32422500,
    },
  },
  'zendex': {
    manta: {
      factory: '0x4Eee19e0856D23fAc3D0bDD867bEb4E1B8c78344',
      fromBlock: 39246,
    },
  },
  'zkSwap-finance-v3': {
    era: {
      factory: '0x88ADD6a7e3C221e02f978B388a092c9FD8cd7850',
      fromBlock: 49205949,
    },
    sonic: {
      factory: '0x6D977fCC945261B80D128A5a91cbF9a9148032A4',
      fromBlock: 18849171,
      blacklistedTokens: ['0xE0590015A873bF326bd645c3E1266d4db41C4E6B', '0xfe140e1dCe99Be9F4F15d657CD9b7BF622270C50'],
    },
    monad: {
      factory: '0xf5Cf2b71B8B368c84C4C4903AF453E790d392285',
      fromBlock: 37612083,
    },
  },
  'zyberswap-v3': {
    arbitrum: {
      factory: '0x9c2abd632771b433e5e7507bcaa41ca3b25d8544',
      fromBlock: 62714800,
      isAlgebra: true,
    },
    optimism: {
      factory: '0x0c8f7b0cb986b31c67d994fb5c224592a03a4afd',
      fromBlock: 105900073,
      isAlgebra: true,
    },
  },
  // 'kumbaya': {
  //   megaeth: { factory: '0x68b34591f662508076927803c567Cc8006988a09', fromBlock: 3520272, sumChunkSize: 100, permitFailure: false, sumChunkSleep: 50, onlyUseExistingCache: true,  },
  // }
  'doma-dex-v3': {
    doma: {
      factory: '0x2e50b586d5bcD04cb6125E028A6a669f7f3cF1C2',
      fromBlock: 1440863,
    },
  },
  'virtus-protocol-cl': {
    base: {
      factory: '0x0e5Ab24beBdA7e5Bb3961f7E9b3532a83aE86B48',
      fromBlock: 42960000,
      eventAbi: 'event PoolCreated(address indexed token0, address indexed token1, int24 indexed tickSpacing, address pool)',
      topics: ['0xab0d57f0df537bb25e80245ef7748fa62353808c54d6e528a9dd20887aed9ac2'],
      extraKey: 'v1'
    },
  },
  'stableswap-xyz-v3': {
    stable: {
      factory: '0x88F0a512eF09175D456bc9547f914f48C013E4aA',
      fromBlock: 4874220,
      extraKey: 'v3',
      blacklistedTokens: ['0xded1660192d4d82e7c0b628ba556861edbb5cada', '0x5d442b349590a6048eb2dc0ec346caa5f47a9ab5'],
    }
  },
  'phlox': {
    lukso: { factory: '0xFce4C544f07E2ca758a179788fe56e6A2941E681', fromBlock: 7393687 },
  },
  'fluxflow-v3': {
    fluent: { factory: '0x69Be606be7Fd2d27C8f9821329c748c77d24FF4f', fromBlock: 2189672 }
  },
  'topaz-cl': {
    bsc: {
      factory: '0x73DC984D9490286E735548f61dfCCec67Af82ed9',
      fromBlock: 98756164,
      eventAbi: 'event PoolCreated(address indexed token0, address indexed token1, int24 indexed tickSpacing, address pool)',
      topics: ['0xab0d57f0df537bb25e80245ef7748fa62353808c54d6e528a9dd20887aed9ac2']
    },
    robinhood: {
      factory: '0xaa5865dC3A60b25D305226d66fd573021f0D8fFB',
      fromBlock: 60744015,
      eventAbi: 'event PoolCreated(address indexed token0, address indexed token1, int24 indexed tickSpacing, address pool)',
      topics: ['0xab0d57f0df537bb25e80245ef7748fa62353808c54d6e528a9dd20887aed9ac2']
    },
    base: {
      factory: '0xaa5865dC3A60b25D305226d66fd573021f0D8fFB',
      fromBlock: 51196358,
      eventAbi: 'event PoolCreated(address indexed token0, address indexed token1, int24 indexed tickSpacing, address pool)',
      topics: ['0xab0d57f0df537bb25e80245ef7748fa62353808c54d6e528a9dd20887aed9ac2']
    },
    ethereum: {
      factory: '0xaa5865dC3A60b25D305226d66fd573021f0D8fFB',
      fromBlock: 25958738,
      eventAbi: 'event PoolCreated(address indexed token0, address indexed token1, int24 indexed tickSpacing, address pool)',
      topics: ['0xab0d57f0df537bb25e80245ef7748fa62353808c54d6e528a9dd20887aed9ac2']
    },
    arc: {
      factory: '0xaa5865dC3A60b25D305226d66fd573021f0D8fFB',
      fromBlock: 21098115,
      eventAbi: 'event PoolCreated(address indexed token0, address indexed token1, int24 indexed tickSpacing, address pool)',
      topics: ['0xab0d57f0df537bb25e80245ef7748fa62353808c54d6e528a9dd20887aed9ac2']
    }
  },
  'turbo': {
    hyperliquid: { factory: '0xc72d2695A203696243Aa3EdD6CC98E43262E007E', fromBlock: 36463669 },
  },
  'kublerx-v3': {
    bitkub: { factory: '0xD679d310008A2595B8d3DeB83bb93EB23F9b0942', fromBlock: 31936260 }
  },
  'intrinsic': {
    rsk: { factory: '0x82dF0a279767021734EcE752979B34b3959C25D8', fromBlock: 8275250 }
  },
  'hyperlynx-v3': {
    hyperliquid: { factory: '0x418CB4e449869e97DB45586EBD9350E1d0424f95', fromBlock: 38231735, permitFailure: true }
  },
  'machima': {
    base: { factory: '0xADd30837a707cCE4567eEa2C27d0617270d54C75', fromBlock: 47460733 }
  },
  'robinswap-v3': {
    robinhood: { factory: '0xea561e058313b96011e5070ca7d0f027a44e3748', fromBlock: 6027503 },
  },
  'swaphood-v3': {
    robinhood: { factory: '0x0Ec554F0BfF0Be6C99d1e95C8015bb0950f6A2C7', fromBlock: 6052562 },
  },
  'up-v3': {
    start: '2026-07-10',
    robinhood: {
      factory: '0x1ac9dB4a2608ba45D6127B1737949b51Bb54B7F3',
      fromBlock: 6184096,
      eventAbi: 'event PoolCreated(address indexed token0, address indexed token1, int24 indexed tickSpacing, address pool)',
      topics: ['0xab0d57f0df537bb25e80245ef7748fa62353808c54d6e528a9dd20887aed9ac2'],
    },
  },
  'parityswap-v3': {
    robinhood: { factory: '0xd479E71C45aEB1E846A7B549c346D62fE77B39bA', fromBlock: 14320075 },
  },
  'giga-dex-cl': {
    robinhood: { factory: '0xEce6eCd61177336ea6Fb9b17937AC439D85EE20B', fromBlock: 10357399 }
  },
  'alandale': {
    start: '2026-08-04',
    methodology: 'Value of the tokens locked in the concentrated liquidity pools.',
    robinhood: {
      factory: '0x16494A80E08Bcb9285D87b67149d7b01774D82F8',
      fromBlock: 27941500,
      isAlgebra: true,
    },
  },
  'brownfi-clamm': {
    hemi: {
      factory: '0x10253594A832f967994b44f33411940533302ACb',
      fromBlock: 4904397,
      isAlgebra: true,
    },
  },
  'helios-v3': {
    start: '2026-05-31',
    rise: { factory: '0xbF30bD8567628Dc4E120b7536d051EaFaA3fD0fa', fromBlock: 12557099 },
  },
  'phera-dex': {
    start: '2026-08-25',
    methodology: 'Value of the tokens locked in PheraDEX concentrated liquidity pools.',
    // Generation-2 PheraCLFactory. The retired generation-1 factory (0xA7e3cBf3A9F12da335531e1dd986B616b6d6ed7c) never created a pool.
    robinhood: { factory: '0x185f43b9E3e956798b7b9CF0a4FE00463aEe064B', fromBlock: 45979598 },
  },
  'inkswap-v3': {
    start: '2027-01-01',
    methodology: 'Value of the tokens held in every InkSwap V3 (concentrated liquidity) pool, discovered from the factory. Staked positions stay in the pools, so gauges are not counted again.',
    ink: {
      factory: '0xAFeB066273E493552Ae422d0BBfeBE9EA96069ab',
      fromBlock: 65310420,
      eventAbi: 'event PoolCreated(address indexed token0, address indexed token1, int24 indexed tickSpacing, address pool)',
      topics: ['0xab0d57f0df537bb25e80245ef7748fa62353808c54d6e528a9dd20887aed9ac2'],
    },
  },
  'raphael-cl': {
    robinhood: {
      factory: '0x5481864ddd46a2D798Df0925C23B7846e776E5E3',
      fromBlock: 56766250,
      eventAbi: 'event PoolCreated(address indexed token0, address indexed token1, int24 indexed tickSpacing, address pool)',
      topics: ['0xab0d57f0df537bb25e80245ef7748fa62353808c54d6e528a9dd20887aed9ac2'],
    },
  },
  'nami-v4': {
    start: '2026-09-13',
    methodology: 'Value of the tokens locked in nami V4 CLMM concentrated liquidity pools.',
    ethereum: {
      factory: '0xD1Bf4A24DC17Da21410a7b047471E191eA538d43',
      fromBlock: 25965060,
      isAlgebra: true,
    },
    base: {
      factory: '0xf4502A98A15e82D66d28D2381E2F3A407ea45b83',
      fromBlock: 51235349,
      isAlgebra: true,
    },
    robinhood: {
      factory: '0xDeDB80903df19f9dB9b393eb66E07511CB9ABdA2',
      fromBlock: 61554171,
      isAlgebra: true,
    },
  },
  'lunya-dex': {
    start: '2026-09-16',
    methodology: 'Counts the tokens held by every pool created by the Lunya factory. Balances are read from the pools directly rather than derived from liquidity, so the stable pools, whose reserves are not on the constant-product curve, are valued correctly.',
    arc: {
      factory: '0x711492DF23F320745de6fD7f0ab9564FDBfeA016',
      fromBlock: 21067506,
      eventAbi: 'event PoolCreated(address indexed token0, address indexed token1, uint8 indexed poolType, int24 tickSpacing, uint24 fee, address pool)',
      topics: ['0x3871766f55926cc6499881a4481d190672266d76354ee598765dea432553fac7'],
    },
  },
  'trenchdex-v3': {
    methodology: 'TVL is the token balances of every Trench V3 (concentrated liquidity) pool created by the Trench V3 factory on PulseChain.',
    start: '2026-06-01',
    pulse: {
      factory: '0xCAeF0a906F3323595A8faA14DF7eDee6F59220af',
      fromBlock: 26817525,
      // zero-liquidity pool whose token0 is another V3 pool contract, not an ERC20
      blacklistedOwners: ['0xa9d452042d4740dfce99ec54dda138d32cde742f'],
    },
  },
  'buglefamily': {
    arc: {
      factory: '0xB09f790A1907a1db006e88F14C4f0168fBee9598',
      fromBlock: 21118790,
    },
  },
  'unitflow-finance-v3': {
    methodology: 'Token balances held in every Unitflow v3 pool, discovered from the factory PoolCreated events.',
    arc: { factory: '0x5bfBCeb73d39F722B1cB83fD2F11736b28c1Be6d', fromBlock: 21068735 },
  },
  'goo-exchange': {
    start: '2026-09-26',
    methodology: 'Counts the tokens held by every pool created by the goo exchange factory on Robinhood Chain, found from its PoolCreated events.',
    // Uniswap V3 fork; pools are CREATE2'd by a separate pool deployer but PoolCreated is emitted by the factory
    robinhood: { factory: '0x221A6239E40709792b0d4bdc140fA36158CD41C7', fromBlock: 73266708 },
  },
  'abyss-dex': {
    methodology: 'TVL is the sum of both underlying ERC20 balances held by Abyss pools on Robinhood. Pools are discovered from factory PoolCreated events. Separate treasury and fee-vault holdings are excluded.',
    robinhood: { factory: '0xe7feF2BC860B25bbdEB6F6AB96d88bAAa77ddad7', fromBlock: 50161538 },
  },
  'architect-swap-v3': {
    methodology: 'Value of the tokens held in the Architect Swap V3 pools on Robinhood Chain, discovered from factory PoolCreated events.',
    robinhood: { factory: '0x3FdaBf7AB5d871B89F1d9DA04Dc2E0733dB70CaF', fromBlock: 22361711 },
  },
  'ouro-dex-v3': {
    start: '2026-09-26', // factory deployed at block 72056673 (2026-09-25 07:42 UTC)
    methodology: 'Value of the tokens held in the Ouro DEX V3 pools on Robinhood Chain, discovered from factory PoolCreated events. Position NFTs staked in the Ouro farms are not added again.',
    robinhood: { factory: '0x9a8442cb89fE713ce7C2f22852e61fBFFeE97EcF', fromBlock: 72056673 },
  },
  'communityv3': {
    start: '2026-09-03', // factory deployed at block 25895766
    methodology: 'Value of the tokens held in every CommunityV3 pool on Ethereum, discovered from factory PoolCreated events.',
    // unmodified Uniswap V3 deployment (same pool init code hash); factory owner burned, so protocol fee is permanently off
    ethereum: { factory: '0x00a38533c68327aBE0Cc265436e036066E2D6B38', fromBlock: 25895766 },
  },
  'vetrade-v3': {
    start: '2026-10-11',
    vechain: { factory: '0xc2faf0f48fb7763b28e6f7e415c50b360cc1a096', fromBlock: 26117867 },
  },
  'camelot-v4': {
    start: '2025-10-21', // factory deployed at block 391829824 (2025-10-21 10:16 UTC)
    methodology: 'Value of the tokens held in the Camelot V4 (Algebra Integral) pools on Arbitrum, discovered from the factory Pool events.',
    arbitrum: { factory: '0xBefC4b405041c5833f53412fF997ed2f697a2f37', fromBlock: 391829824, isAlgebra: true },
  },
  'theorem': {
    // https://app.theorem.markets/markets, Algebra Integral fork; all pools come from the factory Pool event (no custom-deployer pools)
    methodology: 'Value of the tokens held in the Theorem (Algebra Integral) pools on Ethereum, discovered from the factory Pool events.',
    ethereum: { factory: '0xd265f57c36AC60d3F7931eC5c7396966F0C246A7', fromBlock: 24924425, isAlgebra: true },
  },
  'vectaswap': {
    arbitrum: { factory: '0xe84FA17C2Ea423E0dea3C986EE3E1560D684bb2d', fromBlock: 518470299},
    base: { factory: '0xe84FA17C2Ea423E0dea3C986EE3E1560D684bb2d', fromBlock: 53245146}
  },
  'arkhampad': {
    methodology: 'TVL is the value of tokens held in ArkhamPad launch pools (Uniswap v3 style pools created by the ArkhamPad factory on Elysium). Launch liquidity is locked forever.',
    elysium: { factory: '0x75656d8d2A59293DBdA4178F11Af6EE506ef60dD', fromBlock: 65264 },
  },
  'kalos-dex': {
    // Kalos DEX (https://www.kalos.fun): the canonical Uniswap V3 contracts deployed unmodified by Kalos, https://www.kalos.fun/learn/contracts
    start: '2026-11-05',
    methodology: 'TVL is the tokens held in Kalos DEX pools, the Uniswap V3 pools created by the Kalos factory (found from its PoolCreated events).',
    elysium: { factory: '0x8C60243181370bDA9A7d1a45b1249A8263da0158', fromBlock: 915221 },
  },
  'stockiumswap': {
    start: '2026-10-29',
    methodology: 'TVL is the tokens held in StockiumSwap pools, the Uniswap V3 pools created by the StockiumSwap factory on Elysium (found from its PoolCreated events).',
    elysium: { factory: '0x4F66184A9FFabB7f7071D590C2c48DEDf41676f4', fromBlock: 42214 },
  },
  'owlswap': {
    methodology: 'Counts the tokens held by every OwlSwap V3 pool on BSC, Optimism, Polygon, Avalanche and Robinhood, discovered from the factory PoolCreated events.',
    bsc: { factory: '0x8d33DA172e5A27C9661286Ef1c9740de87Aa2F7B', fromBlock: 130483251 },
    optimism: { factory: '0xe243794F0B40C9C98713be5a07F2eEbA61964fCc', fromBlock: 159700584 },
    polygon: { factory: '0xe243794F0B40C9C98713be5a07F2eEbA61964fCc', fromBlock: 97534340 },
    avax: { factory: '0xa03242Dd1e91f54A2104fC6F7D6e6745A9553503', fromBlock: 100681552 },
    robinhood: { factory: '0x67CCfaCA25248cd5cC9efe4c40cDc4AB8a6a49CD', fromBlock: 118454762 },
  },
  'sonevibe-v3': {
    bsc: { factory: '0xE8F28c9702526A309EF7B74c3B9d7579861b5fe0', fromBlock: 137120115, blacklistedTokens: ['0x74d9431C9cD7a1872FCEf824348a8475F6E0Ef99'] }, // SONEVIBE: protocol's own token
    base: { factory: '0xCe4a761e8673928E40F9C573777590b7d7e2212D', fromBlock: 68237882 },
    soneium: { factory: '0x4F93440A790c7356715A99Bfe6482e4c22CDf1bc', fromBlock: 31935876 },
    astar: { factory: '0xB9bFE0b79c1F4f3D2aca857b47270292Bd827e8E', fromBlock: 15857659 },
    ethereum: { factory: '0x9873067f133cA54a93D6627a09F26c5BF1702093', fromBlock: 26718057 },
  },
}

module.exports = buildProtocolExports(uniV3Configs, uniV3Export)
