const ADDRESSES = require('../helper/coreAssets.json')
const { cexExports, defaultTokens } = require("../helper/cex");
const bitcoinAddressBook = require("../helper/bitcoin-book/index.js");
const { mergeExports, getStakedEthTVL } = require("../helper/utils");
const { cosmosStaked, suiStaked, aptosStaked, nearStaked, bittensorStaked, confluxStaked, cardanoStaked, algorandStaked, starknetStaked, aleoStaked, neo3Staked } = require("../helper/stakingHelper");
const { sumTokens2: solanaSumTokens } = require("../helper/solana");
const { unwrapDolomiteDeposits } = require("../helper/unwrapLPs.js");
const { sumTokens: cosmosSumTokens } = require("../helper/chain/cosmos.js");
const { addThetaBalances } = require("../helper/chain/theta.js");

const config = {
  "ethereum": {
    tokens: [
      ...defaultTokens.ethereum,
      ADDRESSES.ethereum.sUSDe, // sUSDe (staked USDe)
      ADDRESSES.ethereum.USDG, // USDG
      '0xb98d4c97425d9908e66e53a6fdf673acca0be986', // ABT
      '0xe7c6bf469e97eeb0bfb74c8dbff5bd47d4c1c98a', // HSK
      '0xa29c9a740de8194e4016747e9a04a84946ada0a5', // NUMI
    ],
    ownTokens: ['0xE66747a101bFF2dBA3697199DCcE5b743b454759'], // GT
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0x234ee9e35f8e9749a002fc42970d570db716453b",
      "0xD793281182A0e3E023116004778F45c29fc14F19",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0x246a2ecd9626f9eda55fffbff5216ed417a904f5",
      "0x840760aed6bbd878c46c5850d3af0a61afcd09c8",
      "0x35b31ae2604dd81d9456205025ea02418dba8242",
      "0xd87C8e083AECc5405B0107c90D8E0C7F70996B84",
      "0x60618B3c6E3164c4a72d352Bde263A5D15f9F7eE",
      "0xa4992ccf2a74132936b87cbf28b5d52304ba3be7",
      "0x6596da8b65995d5feacff8c2936f0b7a2051b0d0",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x1f92332145465f3e536b7be301dde8d420478387",
      "0x2bea9375c50f41f828c4e8eb0da3194449b5f062",
      "0x54c82d26624e85000d1387ee7c9580c3c6d7b5b7",
      "0x0fc73ffb9a0ded685234428e103d26b3762df460",
      "0x7750fe679d47a9e00575ad46043297a234e83fa2",
      "0xa2df23519a6059dbc6f027f6cf8e59bdaecaf56f",
      "0x4bbe1961bd0a6cd1fe3cd8947be15bd8ae2ee562",
      "0xd793281182a0e3e023116004778f45c29fc14f19",
      "0x354e0184a6a6e634ccb07388e2617e05e427563c",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421",
      "0xf379a3d1ab6625eef34347d054cfaeafdf8f24a7",
      "0x9bbe47fe66b3580551aac3124cf9fc6560252b19",
      "0xaaac1183d07c69f5befd22a06211690e953dca17",
      "0xa2f10222b338c9ff3c953b129d1a49258f83f6c7",
      "0xbcf03ce48091e6b820a7c33e166e5d0109d8e712",
      "0x9f1daa35a4ef099c03744dfe3e67a39c4697ebe5",
      "0xa10eca918c71806ac55083d8ac942d4674b0f9ef",
      "0xb11c93f04bb7cc8d2d4aba47fcf73170bcea940d",
      "0x68cdf5d77e75515edf7aa564d36fe3cbe751226e",
      "0x37e1bf9ab62e523f358dafaca86151519f0a2f8d",
      "0xe39ba3f5bcbf0ef7ed31a07e799b8d2010c885cf",
      "0x444c55075086f531a1c02730f41c46b9bbb00a39",
      "0x356b9e62b20f4666e914fb99a9f651e5574f2bf7",
      "0x8cd6437feaeb1a3a0cd65a16de2ad26bff1f5e43",
      "0x7793cd85c11a924478d358d49b05b37e91b5810f",
      "0x2cc81b80a293408a89084c77a0983de0730f731a",
      "0x7a3f9b7120386249528c93e5eb373b78e54d5ba9",
      "0x287a66c7d9cba7504e90fa638911d74c4dc6a147",
      "0x66bbafc7269f1a9e5b454445585275f2b4ead28e",
      "0xd6a8047940a1f71df5f809919c10d9ba0a88786e",
      "0xcf6f5ec73942314c3ec864202b40dcbb1f9477a0",
      "0x76bbb8D5dbedde9cB34882c9588DFa9dEF00B8bc",
      "0xccc5eeebe15291620be733997af60735618548d7",
      "0x6667cfe4698500cec4ed2cf22a9d6dbf15aec81d",
      "0x1e2012e21086C96256CC32F5939Ad8b5e7489Afb",
      "0x6b9C05B935BdAddDDFfa6C315483e02401f31307",
      "0x009c239edda6bda23dc4afc5cca0e6e39ad8e95a",
      "0xe8bf78018d5cfa419f3e96fd159d8ee66906230c", // Aave V4 USDG supplier
      "0x1FE4b8D90a1C7848FCcc189b23f5D318b98BDc90", // Aave V4 USDC supplier
      "0xC5302ab647Bb3b5ebf2A07aCDA03dB352C5E4Bff", // Aave V4 USDT supplier
    ]
  },
  // USDC is arc's gas token, so the native balance already is the USDC balance
  "arc": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
    ]
  },
  "avax": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xD793281182A0e3E023116004778F45c29fc14F19",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xba7946e3aeffe2145e68cd227f113e0038d43d9b",
      "0xb05ebe4b470c4fbc0a5f4a6293741c7985c6a016",
      "0x20ddf011b00e6f134ae10bdb73146500a69c453e",

      // Avalanche X-Chain wallet, counted on the avax chain next to the C-Chain balances
      'X-avax155svs6sgxe55rnvs6ghprtqu0mh69kehk3zye7',

    ]
  },
  "arbitrum": {
    tokens: [
      ...defaultTokens.arbitrum,
      '0xd3ea09206d4a76361e369e16b4ff37a89838623d', // FXNW
    ],
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xD793281182A0e3E023116004778F45c29fc14F19",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x6596da8b65995d5feacff8c2936f0b7a2051b0d0",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421",
      "0xf379a3d1ab6625eef34347d054cfaeafdf8f24a7",
      "0x44b28845422204c81bfe0687f0a987a444c14e67",
      "0x45b48b43a410b6374a16176acef0b72d41a56996",
      "0xc7adfda3aa8525fea8fed6a02134297ffaca3463"
    ]
  },
  "polygon": {
    tokens: [
      ...defaultTokens.polygon,
      '0x98965474ecbec2f532f1f780ee37b0b05f77ca55', // SUT
      '0xd60deba014459f07bbcc077a5b817f31dafd5229', // VATRENI
    ],
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xD793281182A0e3E023116004778F45c29fc14F19",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xa4992ccf2a74132936b87cbf28b5d52304ba3be7",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x6596da8b65995d5feacff8c2936f0b7a2051b0d0",
      "0x54c82d26624e85000d1387ee7c9580c3c6d7b5b7",
      "0x1f92332145465f3e536b7be301dde8d420478387",
      "0x7750fe679d47a9e00575ad46043297a234e83fa2",
      "0x0fc73ffb9a0ded685234428e103d26b3762df460",
      "0xa2df23519a6059dbc6f027f6cf8e59bdaecaf56f",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421",
      "0xf379a3d1ab6625eef34347d054cfaeafdf8f24a7",
      "0xfb8072675ba65fa4157921ff1e522132a33eabb5",
      // polymarket wallets
      "0xc3576be9f63e4f44231e2aef4c6418c255ace998",
      "0x8c9a40369fa7c0b89c93471220bbaa3a0f5cc0e4",
      "0x22b1084664833f846a945e13464e4907537ff1b9",
      "0x8262e577176a1363eaee7fbba1965d38b21180f3",
      "0x9e3614d08cb75318820b4b10d9f995ada175f0b0",
      "0x1389b35399a49195f55b16f7348c07a1554e25ed",
      "0x4dc3bda32a72eadae470e580188b61fa36e9ccea",
      "0xa561cd8e2f3ae87d109ac5adde3d39f36e4b96f1",
      "0x2b0a8c481c2d125b2721b3ea0d4f2804270f0b8f",
      "0x8f39b3617e99f7c429742830208d0ed1f2b66726",
      "0xcf6f5ec73942314c3ec864202b40dcbb1f9477a0",
    ]
  },
  "fantom": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xD793281182A0e3E023116004778F45c29fc14F19",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xa4992ccf2a74132936b87cbf28b5d52304ba3be7",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x6596da8b65995d5feacff8c2936f0b7a2051b0d0",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "bsc": {
    tokens: [
      ...defaultTokens.bsc,
      '0x5d3a12c42e5372b2cc3264ab3cdcf660a1555238', // ARIA
      '0xb208063997db51de3f0988f8a87b0aff83a6213f', // BBT
      '0xa4b68d48d7bc6f04420e8077e6f74bdef809dea3', // BGSC
      '0xfed13d0c40790220fbde712987079eda1ed75c51', // BTR
      '0xaa036928c9c0df07d525b55ea8ee690bb5a628c1', // EVAA
      '0xd55c9fb62e176a8eb6968f32958fefdd0962727e', // FHE
      '0xd5eaaac47bd1993d661bc087e15dfb079a7f3c19', // KOMA
      '0x8dedf84656fa932157e27c060d8613824e7979e3', // STBL
      '0x9123400446a56176eb1b6be9ee5cf703e409f492', // TRADOOR
      '0xe3225e11cab122f1a126a28997788e5230838ab9', // XNY
      '0xc51a9250795c0186a6fb4a7d20a90330651e4444', // 我踏马来了
    ],
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xD793281182A0e3E023116004778F45c29fc14F19",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xa4992ccf2a74132936b87cbf28b5d52304ba3be7",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x6596da8b65995d5feacff8c2936f0b7a2051b0d0",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421",
      "0xf379a3d1ab6625eef34347d054cfaeafdf8f24a7"
    ]
  },
  "optimism": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xD793281182A0e3E023116004778F45c29fc14F19",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x6596da8b65995d5feacff8c2936f0b7a2051b0d0",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "era": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0x234ee9e35f8e9749a002fc42970d570db716453b",
      "0xD793281182A0e3E023116004778F45c29fc14F19",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0x85FAa6C1F2450b9caEA300838981C2e6E120C35c",
      "0xeb01f8cdae433e7b55023ff0b2da44c4c712dce2",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  bitcoin: {
    owners: bitcoinAddressBook.gateIo,
  },
  "tron": {
    "owners": [
      "TBA6CypYJizwA9XdC7Ubgc5F1bxrQ7SqPt",
      "TCYpJ6MMzd9ytoUvD82HnS58iV75QimPh6",
      // "TDHkXgDHEiK5WhaKTccJenZKRyUMTxoREx",
      // "TN1K2zNVA399AHbp51yyPPfjaD9JNLfQpo",
      // "TUt2HuZFZvXAMmF9uh7BqujvMXsZ4F1pif",
      "TCr9697xxWMbZznvpJh8uVQzAQR9cLXZm9",
      // "TDyR4wBeodpigiKmnwyBQC8UfsCH1T25XF",
      // "THhVZfr2Q4J3spWK84Je4ALiFyrnnSq6nN",
      // "TZJNuEg5VaYLR9kdQfjj7WE6jh4vt9JMp2",
      "TYAavN2xCDro5Gdip8UU6W9oQmM43rNxzQ",
      "TLsUUQZCkcrBRxEKqZbpekdq9LWfmnndPg"
    ]
  },
  "cardano": {
    "owners": [
      "DdzFFzCqrhseMuShaXzLDGDBa8jGEjdEjNc83jouqdqBQzk5R52MedutUq3QGdMPiauR5SjbttqdBjDA5g6rf3H6LjpvK3dFsf8yZ6qo",
      "DdzFFzCqrhtBatWqyFge4w6M6VLgNUwRHiXTAg3xfQCUdTcjJxSrPHVZJBsQprUEc5pRhgMWQaGciTssoZVwrSKmG1fneZ1AeCtLgs5Y",
      "addr1qyzppj9mh28q9d7x070j7aphnn6dx5lsh203zukzs7q68jqf08fcmxg8h9tvx8m529hjjnm9g3pt8vlkh95em7nup32sm78295",
      "addr1q9lqxlvk2dk8sffhr56gc4c4lckpv56l4r7wwh474caywurve9ssnt966vmezsfsppfm5sxgu5sqxacp8t7kpjzp9yxqn24ckj",
      "addr1q9lxym523pnns50dyymdv3n8vktyc0nkedr54c8d2prgxsumfyd8qtrg9yr4lqadjtczu6y94rtevjua36rv75v0qsnstezggc",
      "addr1qyxuqrcjfyyz99yx4s307x33tu45944j607cywzvh3ykxw8c0cqknc77ed7uu7v465ufhkuu73ve6x7r9emq8vfkhxts23pyk4",
      "addr1qxnu2g740my0f0k7g9fvmcfhp0q24gxwxmng97njernasd2f0z5l064c94kzhxwnvlhd88rtaaeewe3ulaqqwx36eq5sg4ezxv"
    ]
  },
  "solana": {
    // Exclude delisted The Anthropic Order (TAO),
    // a different asset from Bittensor TAO.
    blacklistedTokens: [
      "9cYXqd1ggyMTjwZFWnbDuf5EfLEcLuumMG67jRkJpump",
    ],
    "owners": [
      "u6PJ8DtQuPFnfmwHbGFULQ4u4EgjDiyYKjVEsynXq2w",
      "HiRpdAZifEsZGdzQ5Xo5wcnaH3D2Jj9SoNsUzcYNK78J",
      "CLNEVwuSAiGsvPtE74yLhda4beNfd8qfZXVKkUcAJZDL",
      // "CVMV7614DjSjY114GwHhG1HNFXofceziDpuGz7VjDD5K",
      "G9XFfWz6adb9wFDKN2v7HfmJDgAc2hirrTwBmca4w26C",
      // "E2tbmDk29G6jHdrgwHC6kXGFfDsyrXUyWjD3e3ZB4oNp",
      // "EnYo9PZuYwhJNi2hnk5AgsJaoNegscFF5CJkSPx1f7td",
      // "HMbkbJVNitT3t4EtaDJeUtwfTFGYcjU6vhE7h7dqxDzJ"
      "Egf5D8NKBivJavLKmCssE93J7X6fKvEPQwFTWLZUnaSN",
      "AGrghB4tNEJhWsPoQ73We5KAvgp6q512BkBx6fqY4i4b",
      "DevD35PrcsJfg9CwpypmrD7GsYMRQpZQx6rfeSbkVtFp",
      "5zzEaL86dT4cTz6reodbz6Rg9Wvet18216DTiWGEVLFG",
      "J2f6waBNipqqn2k6d9uw3bwpbapGr2pLKZd9mDczCgfz",
      "82KzHDyeqYckpoppcby7ZyWvWUyEwHLxDWfCTSMG6dn9",
      "BmDYcavQw3hKZAvXQt5QMkj5dBtpmhCCGJkH26SRkPxA"
    ]
  },
  "ripple": {
    "owners": [
      "rHcFoo6a9qT5NHiVn1THQRhsEGcxtYCV4d",
      "rLzxZuZuAHM7k3FzfmhGkXVwScM4QSxoY7",
      "rNnWmrc1EtNRe5SEQEs9pFibcjhpvAiVKF",
      "rNu9U5sSouNoFunHp9e9trsLV6pvsSf54z",
      "rhnS6iYGnrmh8NEgEKq3sBgF4FMLD9dHGf",
      "rHJ2fHJvW97WY5X7BTBpXKCaJut8yUPxjd",
      "rUCr6r96XPLkyPGyAMSz4Ss6BBBXT3cnKe"
    ]
  },
  "starknet": {
    "owners": [
      "0x00e91830f84747f37692127b20d4e4f9b96482b1007592fee1d7c0136ee60e6d",
      "0x016dd5370bfa06e862508e8b81b8f676327b55404231bfb5b34c1df10ddd8963",
      "0x003cb9938085c5b9f15a02c46ec8eadfe9c418ba49290c02d77187fb0d5f142a"
    ]
  },
  "algorand": {
    "owners": [
      "BVMEUTF37WNEQ6GYCZISRFHGLEMOKT5OCPPTTJXVED6JBSXKF6YJJRZRI4",
      "7BL55CRKRASIQI263JQ5H5A4JJQFSHL7RWXMCKM6YDZAIJVEZQ76SXF2S4",
      "4EHCQSBDXQDSR4MFASDP2TGNKVDCJEKA5FUCHLAJ7FVTANR42JISNPV6UU",
      "T7UJYD2LY7JDRVMEYMSZLMICTFZIUR3NDG3KFTFTEFQBLVCNNQXXALU7ZE"
      // "YGR5VO4VWBTWPWZKXBPNBPUGCM5BLP7DVAH2AF6LXAZBM5QKQGAXY5IXII" // getting account not found error
    ]
  },
  "base": {
    tokens: [
      ...defaultTokens.base,
      '0x29cc30f9d113b356ce408667aa6433589cecbdca', // ELSA
    ],
    "owners": [
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0xa4992ccf2a74132936b87cbf28b5d52304ba3be7",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x6596da8b65995d5feacff8c2936f0b7a2051b0d0",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0x1f92332145465f3e536b7be301dde8d420478387",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "litecoin": {
    "owners": [
      "LaH52f9sspcacPMf2Z7mU5tkhKcWJxvAgA",
      "LYyhXjiwi7qcrf1QVwdPpFSptwRZ8L8PuW",
      "Lc3BUJTitygdVPCyiBTwA2HephzBKnHPaH",
      "LNyjBuigbWcHYQYbVKxk15u3Ux23QvEnS9",
      "LQFZFmkrmxuyL5TCjuVxngM4wRFdM2a9EW",
      "MQ4wXRL6etqkEPrLm4f1FKu2eXTM7EMgXo",
      "LZZH8R24wpRVN9g2qM9Rh2BmfcTvThDtpE",
      "LfTLSHKuxtXUW9KzGiQRu3wtwnwhVhuWge"
    ]
  },
  "manta": {
    "owners": [
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x6596da8b65995d5feacff8c2936f0b7a2051b0d0",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "mantle": {
    "owners": [
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  // Pi mainnet is a Stellar fork and reuses the G... address format, but only this
  // one of gate's stellar-shaped addresses exists on Pi - the rest are stellar-only
  "pi": {
    "owners": [
      "GBC6NRTTQLRCABQHIR5J4R4YDJWFWRAO4ZRQIM2SVI5GSIZ2HZ42RINW"
    ]
  },
  "polkadot": {
    "owners": [
      "1JVrK16XZm9vyZjHoYVPjtZ35LvTQ4oyufMoUFTFpAUhath",
      "16ccyj8JqnP8d2DSaifgek6kSSBAu5cGtd4mu2uXTg4H6mSU",
      "14ooXLY2gmiUTVym9SnKxNwEgcoikXzMEav2kiLjr7pPPHPR",
      "1665ypcQXKmqXtjE9yuWsZqK5MQmBQokFjPGLq5SvoKAWBjQ", // Gate Earn, nominator (bonded DOT stays in the account)
      // "123tA7zfH9XdqHX5v9W4mB4VfmrjE95yJvdvMbpWv5V851rX",
      // "15NtvAi8CGHrbaUBvXdki8GXc5YfHM9yTv6HGmaYDetLH2ob",
      "15dZTKqG6YZiQNiisMZP1DT4J6J9bmEEC4Bkz24nMC1ccRe2", // Gate Earn 
      "15FWs1pcTz8NbjGvBAMzmqUdWPnaLhBPwDNsJEVoAG4jc22n", // Gate Earn, nominator
      "14cfiN47RHaKnMiW77pATFmjTpBijv8SzKgRgv7Ct1QmA8cA"
    ]
  },
  "scroll": {
    "owners": [
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "sei": {
    "owners": [
      "sei1xunyznpjmj9jv5e2zwngp2qrzmulr2gg45sg0h",
      "sei155svs6sgxe55rnvs6ghprtqu0mh69kehwl7mxz",
      "sei1jm068whkhkxk48gx80ppm2m0nwy677prmjk402",
      "sei1n5ukn9q2r5vrgt6su0e6cvm5lyxe2cn9vsqw3v"
    ]
  },
  "stacks": {
    "owners": [
      "SP33XEHK2SXXH625VG6W6665WBBPX1ENQVKNEYCYY",
      "SP15R31KXD5C0N9ESSG7B28M3DP6ZQE2GSED759B3",
      "SP3RWVFCERVDYEE1F9630H13P0Q0GEAGDC9MW9BJ0"
    ]
  },
  "taiko": {
    "owners": [
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x6596da8b65995d5feacff8c2936f0b7a2051b0d0",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421",
      "0xf379a3d1ab6625eef34347d054cfaeafdf8f24a7"
    ]
  },
  "0g": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071"
    ]
  },
  "abstract": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071"
    ]
  },
  "acala": {
    "owners": [
      "21B6SER8NUWRVZcNM8LjAkYoVvms1EN1sKCfxJgTtN7MWpWm",
      "26VDZeYLgh8QBcG5e3TvRkkzuHc7SuuUn2c63sLY6E19vDaU",
      "24gQ7Fx4XgTk262QCmaZjPbV9UEfJNHZ7zTLuYmkUfmGCMwH",
      "25FVW68A3B38AAWpyrRzV8vn4vybqBTBMKdbRc1YrCqD64b7"
    ]
  },
  "aelf": {
    "owners": [
      "2ZwykiMYYMPx7NUodb4Z9VRzYqLrrxEpPcVuNKwT3kSQaSerQW",
      "21Te3eubq6Yc7kv2FzVUvBLiyQnTZVe7nXodvexsKSZYBeoYuR",
      "MTCNynuhCFJsFAwExEsXWe6tnydfnyv7WqA1SxVfsE9DT3YiG"
    ]
  },
  "aeternity": {
    "owners": [
      "ak_6sssiKcg7AywyJkfSdHz52RbDUq5cZe4V4hcvghXnrPz4H4Qg",
      "ak_2tNbVhpU6Bo3xGBJYATnqc62uXjR8yBv9e63TeYCpa6ASgEz94",
      "ak_2UHGyGVYKx8L7EgPw88x3Dm2CK9WerYSTVWDf6RLuNEUxKu6q8"
    ]
  },
  "agoric": {
    "owners": [
      "agoric155svs6sgxe55rnvs6ghprtqu0mh69keh3wdjs4",
      "agoric1jm068whkhkxk48gx80ppm2m0nwy677pryr9uea",
      "agoric1xunyznpjmj9jv5e2zwngp2qrzmulr2gg29rpeq",
      "agoric1n5ukn9q2r5vrgt6su0e6cvm5lyxe2cn9npn88m"
    ]
  },
  "ailayer": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "airdao": {
    "owners": [
      // "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      // "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      // "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      // "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "akash": {
    "owners": [
      "akash1xunyznpjmj9jv5e2zwngp2qrzmulr2gg4rvesv",
      "akash155svs6sgxe55rnvs6ghprtqu0mh69kehwgz2ee",
      "akash1jm068whkhkxk48gx80ppm2m0nwy677prm92ys3"
    ]
  },
  "aleo": {
    "owners": [
      "aleo1svz4av4u2fazqse02mkq9x26602hncucnp27ujuucha5c9a7j5qq2nklgu",
      "aleo18lpsmdx0hzwhw6ejaad5j8hjngwddyn0ap8ws8cr0z7gls4k4s9qz5ww07",
      "aleo10rh5ssy6d30nmujwjl6643kzyp2ckvhj6jhl9e4tefttw58hmgyq2kntqg"
    ]
  },
  "casper": {
    "owners": [
      "0202f89b7f0329ef356ad5315f03f5ac2ec0eb248055a806b4b4465132b96a879b86",
      "0203f3f44c9e80e2cedc1a2909631a3adea8866ee32187f74d0912387359b0ff36a2",
    ]
  },
  "flux": {
    "owners": [
      "t1YvimnGBmVA7xDiPnqwbKsvujmSJz4X5m2",
      "t1NuCztsAfdTWfuowWCKneUPDys5S4puiBW",
    ]
  },
  "allora": {
    "owners": [
      "allo155svs6sgxe55rnvs6ghprtqu0mh69kehdq4wh6",
      "allo1xunyznpjmj9jv5e2zwngp2qrzmulr2ggktma70"
    ]
  },
  "alephium": {
    "owners": [
      "17R6Ptkz9i1LhiKyMhnitUMkgFygGeeQUFZvRx6GgV8Fc",
      "13fKFYVSosvQZKhPP8izubADEn6q9a4np3uqw3YWjA6Hk",
      "133kTjVSJA9VDrybSVCWahbQ5BQ5WevtLmHoGKp83dGPT"
    ]
  },
  "apechain": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "aptos": {
    "owners": [
      "0x0cf869189c785beaaad2f5c636ced4805aeae9cbf49070dc93aed2f16b99012a",
      "0x664208180d23956463ab9bf0a8f2a8f095bca2e27ac9c60623a4e22e78456d3f",
      "0x92db577132c7e9540bbedbff16f81c46cf2f5a81ba4bba3f53f4ca5c0322a77c"
      // address not found
      // "0x8b88f330e9ee14c6571d6707c48858bdd126d715c5df145eee58f4f4f6217898",
      // "0x107ffec1dd5c5faa26dbff442253ae9fc2cb026e3e9b55a6613c10cc90904a40"
    ]
  },
  "arbitrum_nova": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0xa4992ccf2a74132936b87cbf28b5d52304ba3be7",
      "0x6596da8b65995d5feacff8c2936f0b7a2051b0d0",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  // "archway": {
  //   "owners": [
  //     "archway155svs6sgxe55rnvs6ghprtqu0mh69kehkcnf25",
  //     "archway1jm068whkhkxk48gx80ppm2m0nwy677prr4m8ru",
  //     "archway1xunyznpjmj9jv5e2zwngp2qrzmulr2ggdna6rp",
  //     "archway1n5ukn9q2r5vrgt6su0e6cvm5lyxe2cn95hdua6"
  //   ]
  // },
  "arweave": {
    "owners": [
      "_m4ftvKoEnbB7toHVBkuZWXYRK0j1mmgyHsug2ayffY"
    ]
  },
  "astar": {
    "owners": [
      "WEo9Gi7T28niGb3pTwcHFDgGW4PjKDQvcS1stTxa68v73nQ",
      "bYvGgqKmEkmQKEm7P4oYFRsfrteAzksqKqRyT82mx2iWSZt",
      "Zk6pJF3cE67Eo15g7BSqtGMv3XC2T8xBHggq8ZFAPnpnpnY",
      "aKCD8R97ifVNsVWTC2sbdbeqWG8ZGJaQcrwMBo3XvrmgR4N",
      "ZYy1Km8LjwxZejpdnDHLm6rhEuC1qH3w2T5mLKiCHPCZoAA"
    ]
  },
  "aura": {
    "owners": [
      "aura155svs6sgxe55rnvs6ghprtqu0mh69kehc9c0z6",
      "aura1jm068whkhkxk48gx80ppm2m0nwy677prdgsptj",
      "aura1xunyznpjmj9jv5e2zwngp2qrzmulr2ggrwkut0",
      "aura1n5ukn9q2r5vrgt6su0e6cvm5lyxe2cn962x645"
    ]
  },
  "aurora": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "babylon": {
    "owners": [
      "bbn155svs6sgxe55rnvs6ghprtqu0mh69keh5d7ul6"
    ]
  },
  "band": {
    "owners": [
      "band155svs6sgxe55rnvs6ghprtqu0mh69keh6u00ct",
      "band1jm068whkhkxk48gx80ppm2m0nwy677pr038p3r",
      "band1xunyznpjmj9jv5e2zwngp2qrzmulr2ggphpu37",
      "band1n5ukn9q2r5vrgt6su0e6cvm5lyxe2cn9cn3609"
    ]
  },
  "beam": {
    "owners": [
      "11d33ef5b07f977a51dc3aad64c49abf56c759c0059a468926b82a133a15b39d7bc"
    ]
  },
  "berachain": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071"
    ]
  },
  "bifrost": {
    "owners": [
      "c2TQGFWqK1WsKzWizpdf9V6uzCgnVqw7Yz9Va7G2wjQPHTY",
      "hLaXgNj9XdVZNeE1uwpv9hJKM2wEBPQ2GPZb8mLEodCnpB2",
      "fXm5HnSzWxqPrQYae4UDnXnZXfV5dmUNEEpSpCYdFPK4z69",
      "g6rU7xYW1YDXvtyMiutyXs5UzQRcSw6bZR4xsSLznTFxfxW",
      "14cfiN47RHaKnMiW77pATFmjTpBijv8SzKgRgv7Ct1QmA8cA"
    ]
  },
  "binance": {
    "owners": [
      "bnb155svs6sgxe55rnvs6ghprtqu0mh69kehphsppd",
      "bnb1jm068whkhkxk48gx80ppm2m0nwy677pr56c0g9",
      "bnb1nj68zufj3axulhletk4qut5ztn30fah9nhscg0",
      "bnb1hv30rmjgu0wvtyyrzvm6njs8u2dc5l6aydw3gh",
      "bnb1r4vvasqg7tsh9u4kl68ywskg3rq8juf6f640jz",
      "bnb1agsyvgg2m45p5pef5xaetemhwcp3v84qgprhzq",
      "bnb1hpcfdtv84srdq7n9a7mhnnmd3jwuda97dqzftu",
      "bnb19yhugy8qzps8rur4mnp6tnz8w6nh7qrqz05yj0",
      "bnb1n5ukn9q2r5vrgt6su0e6cvm5lyxe2cn9rcw5kr"
    ]
  },
  "bitchain": {
    "owners": [
      "1G47mSr3oANXMafVrR8UC4pzV7FEAzo3r9",
      "18AV9vQZYm6yvG1W5JadaHSHR2b2xzujLf",
      "1EkkGXR7dTbZbrKFKoe6YEP4gj4GzMeKvw",
      "1HpED69tpKSaEaWpY3Udt1DtcVcuCUoh2Y",
      "14kmvhQrWrNEHbrSKBySj4qHGjemDtS3SF",
      "162bzZT2hJfv5Gm3ZmWfWfHJjCtMD6rHhw",
      "3HroDXv8hmzKRtaSfBffRgedKpru8fgy6M",
      "1FLKsCiEsABS7LysfDA8R181TQ6eLjoxPv"
    ]
  },
  "bsv": {
    "owners": [
      "162bzZT2hJfv5Gm3ZmWfWfHJjCtMD6rHhw",
      "1EkkGXR7dTbZbrKFKoe6YEP4gj4GzMeKvw",
      "1G47mSr3oANXMafVrR8UC4pzV7FEAzo3r9",
      "1MEPB525tEHRFLdq6aR8d2t8jaaRQj2iWX",
    ]
  },
  "bitcoincash": {
    "owners": [
      "1G47mSr3oANXMafVrR8UC4pzV7FEAzo3r9",
      "18AV9vQZYm6yvG1W5JadaHSHR2b2xzujLf",
      "1EkkGXR7dTbZbrKFKoe6YEP4gj4GzMeKvw",
      "1HpED69tpKSaEaWpY3Udt1DtcVcuCUoh2Y",
      "14kmvhQrWrNEHbrSKBySj4qHGjemDtS3SF",
      "162bzZT2hJfv5Gm3ZmWfWfHJjCtMD6rHhw",
      "3HroDXv8hmzKRtaSfBffRgedKpru8fgy6M",
      "1FLKsCiEsABS7LysfDA8R181TQ6eLjoxPv",
      "1MEPB525tEHRFLdq6aR8d2t8jaaRQj2iWX"
    ]
  },
  /*
  "bitgert": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  */
  "bitkub": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "canton": {
    "owners": [
      "Gate::1220660fcee9042e5d36a50eccee8b6ff3e79cc3612ad41b7ec056c5c6cddacf864b"
    ]
  },
  "bittensor": {
    "owners": [
      "5CNChyk2fnVgVSZDLAVVFb4QBTMGm6WfuQvseBG6hj8xWzKP",
      "5HgKqPsEz17fBVCvd5cgWbGbapBXCn48p8LHjjvAub2kvVyd",
      "5FsWP1GxpzT11xyFBojKpE75pzp54ESDA6BYbRMPJ2nsCZE5",
      "5GSbmqT4LV2PA3TfxtakZySNkTZ1b3bqPRMo7UbBfZrp6d8k",
      "5H9nqVMLfYWN6MiiCLrWjR1ADjR7V7FcBEenBY66NiHeKucE",
      "5FgNa2o3ZWJrLphz9UmAK6wacCC53caJupwwXd7rKvPEyksF"
    ]
  },
  "bittorrent": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x6596da8b65995d5feacff8c2936f0b7a2051b0d0",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "blast": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x6596da8b65995d5feacff8c2936f0b7a2051b0d0",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "boba": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "bone": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  // "bouncebit": {
  //   "owners": [
  //     "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
  //     "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
  //     "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
  //     "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
  //   ]
  // },
  "bsquared": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "btr": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "callisto": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  /*
  "canto": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  */
  "celestia": {
    "owners": [
      "celestia155svs6sgxe55rnvs6ghprtqu0mh69kehje7a6w",
      "celestia1jm068whkhkxk48gx80ppm2m0nwy677pr85knnx",
      "celestia1xunyznpjmj9jv5e2zwngp2qrzmulr2ggfjswnm",
      "celestia1n5ukn9q2r5vrgt6su0e6cvm5lyxe2cn9skqgdq",
      "celestia10v2gu0vvdeuv8pexnl98lmyva4cq8jkavlk9w4"
    ]
  },
  "celo": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x6596da8b65995d5feacff8c2936f0b7a2051b0d0",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "chainx": {
    "owners": [
      "5PwXDxpqSNF8oZN99EFY1PbFURdrsTmiHJ38sYYhdSKw5fjn",
      "5VFeMNx3kas7Vc1rS9NjGPoSsnU7K9KBC1SYy7CmqJDjV5iE",
      "5U1vHpXs74mqUAGbmxLoKmyE3RqbhQrsmJU4LqsnbH3nezDb"
    ]
  },
  "chz": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "clv": {
    "owners": [
      "jHCPYN1HbjjwkKZnLYHYDS5onRwjVHSgTmkU7mDcxQFQ1C3BR",
      "jHHhfVRQp3xZj1cS3qCfQh61yqJZjj8DvgTsXrnH2c7HobQWB",
      "jHFtr32pXtwu4r6CNPvn3zirU5VCHaac12RiniTiEzZ3useUz",
      "jHGTwRrzdQSUSzAgoB1dUkUBkzwwE7PmdFku3EWx3N67rmDRT"
    ]
  },
  "cmp": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "concordium": {
    "owners": [
      "3rzzW6gBVMWXajrh3QLE8aFtmGQbdVFvCmKrcxsYBQxnfywfrR"
    ]
  },
  "conflux": {
    "owners": [
      "cfx:aasusb60hfktf87fx1jg8m4cnnhebrew92f4swayt0",
      "cfx:aase06fdw4cdrsrazhhzebshu9z2ds4zvu8j9zv3ad",
      "cfx:aat80d5bu6rp5redv18g4yec8bv8ssheee8c9zur0a",
      "cfx:aam0nuzv9bu14e68xb390bjcc3t6du0bn2tcy8rde0"
    ]
  },
  "constellation": {
    "owners": [
      "DAG4TETUwraLYX1mYdC8ymUxxWsoNZPffUpDf4Ar"
    ]
  },
  "iota": {
    "owners": [
      "0x62f36b79d7ea8ae189491854edd9318b29c75346792177b230a95f333ffa53ad"
    ]
  },
  "mina": {
    "owners": [
      "B62qm7vP2JPj1d8XDmGUiv3GtwAfzuaxrdNsiXdWmZ7QqXZtzpVyGPG"
    ]
  },
  "decred": {
    "owners": [
      "DshHFVeVJofCFKFDgzB1FyzvqkpMLDnLnFa"
    ]
  },
  "nervos": {
    "owners": [
      "ckb1qyq8cakcjf490h7vj9gegzhj8pur7hsguz3qlu2e5u",
      "ckb1qyqqjtaucwu2mzz67ndua5jvd2wrl5ejr73q2upyca"
    ]
  },
  "core": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421",
      "0xcf6f5ec73942314c3ec864202b40dcbb1f9477a0"
    ]
  },
  "coti": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
    ]
  },
  "cosmos": {
    "owners": [
      "cosmos155svs6sgxe55rnvs6ghprtqu0mh69kehrn0dqr",
      "cosmos1jm068whkhkxk48gx80ppm2m0nwy677prk78rft",
      "cosmos1hpcfdtv84srdq7n9a7mhnnmd3jwuda970ya92j",
      "cosmos19yhugy8qzps8rur4mnp6tnz8w6nh7qrqqttgnp",
      "cosmos1xunyznpjmj9jv5e2zwngp2qrzmulr2ggccp7fk",
      "cosmos1n5ukn9q2r5vrgt6su0e6cvm5lyxe2cn9pu3chd",
      "cosmos10v2gu0vvdeuv8pexnl98lmyva4cq8jkaa4845c"
    ]
  },
  "cronos": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0xa4992ccf2a74132936b87cbf28b5d52304ba3be7",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "cube": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "dash": {
    "owners": [
      "XqjxbhVwksb7WXG5iJSh3bWnKSpvEYjG1P",
      "XpSb6n51bAp9knuqBgxKPm4rX4dy3rjSjY",
      "XsW53Lonn2fAPX7QPvnrjXugSqCbDcmBpj",
      "XeSckx4kUZapSYT2B5HfabX575ETHqUX8i",
      "XfiSpp6vf1tWEDMdReptNBy6ZYU3Gbozpo",
      "7iaS3jCJWm5xRf7PvoLAm4eHFNhH3FETUG",
      "Xq2AhTN8psQ2GHaTX6UMGXooHjgLGjFNkp"
    ]
  },
  "defichain": {
    "owners": [
      "8W8yVQDEaQiJ5PB4Hy8CvKj9pBtD3zqkhb",
      "8UqbzUnJQhwLKepomMdqGVHE1ohFpnzjSr",
      "8VRBbA5ReQXCq9VS6m9s9G2AnUjd74nwQn"
    ]
  },
  "doge": {
    "owners": [
      "DLCDJhnh6aGotar6b182jpzbNEyXb3C361",
      "DJtqonMkvsVr8rVr4Pdf5zYfZrnaLSdnwi",
      "DKRg7bL5s1NbWp1VMKhP1gbw6mqydnoX2u",
      "DMxKkM6Y7jLrmahRGdUCRmPVVdMCZh7QKy",
      "D8tsTxMVpGGWpc333my1Gpzt9sP4YQjoDx",
      "DAAhXpPfziaCcGweJMWE4RSucLcee7NcqL",
      "A8c3xNz2mqsDLFwv5KL5fpH12QEwDaoTXo",
      "DKURQTetAa5ieMAUPo9gxmHcLXpwes8kH1",
      "DBTkQXvbMHQM7fw2YcXrxzayCiaVkx641i",
      "9y8WDTKcBrzKPuun9dsDsbnFrZ6SJCxSxc"
    ]
  },
  "dydx": {
    "owners": [
      "dydx155svs6sgxe55rnvs6ghprtqu0mh69keh22pfq5",
      "dydx1jm068whkhkxk48gx80ppm2m0nwy677prl8f8fu",
      "dydx1xunyznpjmj9jv5e2zwngp2qrzmulr2gg3p06fp",
      "dydx1n5ukn9q2r5vrgt6su0e6cvm5lyxe2cn9g9luh6",
      "dydx10v2gu0vvdeuv8pexnl98lmyva4cq8jka5vf350"
    ]
  },
  "dymension": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "edg": {
    "owners": [
      "hp7fFnvDbtF2PPydXhf33kXZULyqgUTJVYH7FkZVoKtfhoD",
      "o8Enfv8XpWDiS3gvSprJ3xixqBEHN1vDCwhCpQdhfDh5EPb",
      "mKRLHKrNoqZYup1VAwVbgoDD1on8pPzZAnx4Vqr66yoMFSJ",
      "mtWj7VwtJQwgzJSGFnvMS8W8UYifdZcnVyCaZ5eTe3kF4Jj"
    ]
  },
  "elastos": {
    "owners": [
      "EKk4HeHnLvMpxFiSbjVizcrCB1nVt39Bwe",
      "EWwQTNN6ehrVLBh4imEYtQr61txBE2ARUk",
      "Eb1wiohh195bcZrsPowoMdNRmaaJk4wbai",
      "EftXuMPJRVxKjFKQ2Z3oiayi5hL4v56u5R",
      "EdGT5d52SZhYASQpMdCydpnv1iiS4j2YoA"
    ]
  },
  "elrond": {
    "owners": [
      "erd1p4vy5n9mlkdys7xczegj398xtyvw2nawz00nnfh4yr7fpjh297cqtsu7lw",
      "erd1lptaaz323qjgsg67mfsa8aquffs9j8tl3khvz2v7creqgf4yeslsf2u99c",
      "erd1cx3a4wu4kpnk0ke2hp0dp05xzvapt0lr4q86q97thqepvas2sxqsnh0533",
      "erd1nl5fcr6tclfr34vycvjetvgzn9eg53mdrxm29n9ny9spt4zddshs73yd0p"
    ]
  },
  "elys": {
    "owners": [
      "elys155svs6sgxe55rnvs6ghprtqu0mh69kehrnk2dp",
      "elys1jm068whkhkxk48gx80ppm2m0nwy677prk77yyf",
      "elys1xunyznpjmj9jv5e2zwngp2qrzmulr2ggcccey5",
      "elys1n5ukn9q2r5vrgt6su0e6cvm5lyxe2cn9pugl60"
    ]
  },
  "energyweb": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "enuls": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "eos": {
    "owners": [
      "gateiowallet",
      "ha2tanbqg4ge",
      "eos32signhw1",
      "g4ydgmjug4ge"
    ]
  },
  "eos_evm": {
    // "owners": [
    //   "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
    //   "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
    //   "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
    //   "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    // ]
  },
  "equilibrium": {
    "owners": [
      "cg3QZnNBPvXUiaAJzXqR1Ria2egcLXgmmRu9wGa2nQk5aV7FP",
      "cg8igunJcEk6hGCxhpkYCginE43SayNKELcZMN8grcbyNtcg9",
      "cg6usTPiL5jS36gj2PUeqzMciJE58pphJgaQcDp8513jVAtc8",
      "cg7UxrDtRbE1REmDTAZWGk6x1Dgp5MdrvuuarjsMsNaoS4eUp"
    ]
  },
  "ergo": {
    "owners": [
      "9iKFBBrryPhBYVGDKHuZQW7SuLfuTdUJtTPzecbQ5pQQzD4VykC",
      "9gQYrh6yubA4z55u4TtsacKnaEteBEdnY4W2r5BLcFZXcQoQDcq",
      "9f5WpnpDCAWHXk4HYARp7NKBJV58QSkCKAC2vucsaVBjPgKsght"
    ]
  },
  "ethereumclassic": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0x246a2ecd9626f9eda55fffbff5216ed417a904f5",
      "0x840760aed6bbd878c46c5850d3af0a61afcd09c8",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0x4bbe1961bd0a6cd1fe3cd8947be15bd8ae2ee562",
      "0xd793281182a0e3e023116004778f45c29fc14f19",
      "0x35b31ae2604dd81d9456205025ea02418dba8242",
      "0x354e0184a6a6e634ccb07388e2617e05e427563c",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  // "ethf": {
  //   "owners": [
  //     "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
  //     "0x6596da8b65995d5feacff8c2936f0b7a2051b0d0",
  //     "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
  //     "0x54c82d26624e85000d1387ee7c9580c3c6d7b5b7",
  //     "0x7750fe679d47a9e00575ad46043297a234e83fa2",
  //     "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
  //     "0xd793281182a0e3e023116004778f45c29fc14f19",
  //     "0x354e0184a6a6e634ccb07388e2617e05e427563c"
  //   ]
  // },
  "etlk": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "etn": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "evmos": {
    "owners": [
      "evmos1p5rs093e2te0hfva6phjksj6eeqtfyh7ma0cjz",
      "evmos1r39hpgukssmtng9feafqt3u8awqmk4vv7vvwtl",
      "evmos1ezptzyd8tsxx2l79qlqyl07d9nycfur36wpmyf",
      "evmos1ll4s7cv8rtxmfqudl3k4pqhsv0nn3eppwgmrq9"
    ]
  },
  "fetchhub": {
    "owners": [
      "fetch155svs6sgxe55rnvs6ghprtqu0mh69kehswxfz5",
      "fetch1xunyznpjmj9jv5e2zwngp2qrzmulr2ggt9g6tp"
    ]
  },
  "filecoin": {
    "owners": [
      "f1d7mq36vf6osdhcd32i6k3wyb223mdjlxnafnala",
      "f1z7izlq5yv2wkrt6ks4fnzscesnd6kntt6vovqai",
      "f1pbcpx47wwpb5za2stdz3skfcplmk6zxi7hwv3sy",
      "f1cmzppebswhxdvb6ki7rgi6y7xcnjahgxcuy4vua"
    ]
  },
  "findora": {
    "owners": [
      "fra1p4vy5n9mlkdys7xczegj398xtyvw2nawz00nnfh4yr7fpjh297cqsxfv7v",
      "fra1lptaaz323qjgsg67mfsa8aquffs9j8tl3khvz2v7creqgf4yeslsjufhy6",
      "fra1cx3a4wu4kpnk0ke2hp0dp05xzvapt0lr4q86q97thqepvas2sxqsgp6xsn"
    ]
  },
  "flare": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421",
      "0xcf6f5ec73942314c3ec864202b40dcbb1f9477a0",
      "0x8ea539c58943e1ae034335dadca82014833c8282",
    ]
  },
  "fogo": {
    "owners": [
      "u6PJ8DtQuPFnfmwHbGFULQ4u4EgjDiyYKjVEsynXq2w",
      "BmDYcavQw3hKZAvXQt5QMkj5dBtpmhCCGJkH26SRkPxA"
    ]
  },
  "flow": {
    "owners": [
      "0xb65cb9286d8eab6c",
      "0x4f45575f29f5dffb",
      "0xa008dc1bf48aa10d"
    ]
  },
  "ftn": {
    "owners": [
      // "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      // "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      // "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      // "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "fuel": {
    "owners": [
      "0x778c29331c90bc9d986dd790c6ed7225e1b9d0857952d4be81e91f0dfbc57a2e",
      "0x188f36048cd9353bdd3809e349d20deab4cacad709d7cce64f2a417e55d27ec5",
      "0xdd8861e6d56cfde6c3a017e246e0ff26d29ff30d08eef4e927d221a6a0b765c1"
    ]
  },
  "fuse": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "fusion": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "gatelayer": {
    ownTokens: [ADDRESSES.null], // GT (native)
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071"
    ]
  },
  "gravity": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe"
    ]
  },
  // "gochain": {
  //   "owners": [
  //     "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
  //     "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
  //     "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
  //     "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
  //   ]
  // },
  "harmony": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0x246a2ecd9626f9eda55fffbff5216ed417a904f5",
      "0x840760aed6bbd878c46c5850d3af0a61afcd09c8",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421",
      "one1p5rs093e2te0hfva6phjksj6eeqtfyh7kashr4"
    ]
  },
  "hedera": {
    "owners": [
      "0.0.29000"
    ]
  },
  "heco": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x6596da8b65995d5feacff8c2936f0b7a2051b0d0",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "heiko": {
    "owners": [
      "hJFVeb7Z8zaQSPwjw8x6rRySFtxzk4KJrUCGs1pk71CQGyqd1",
      "hJLomiXgMJo2R5zPeRsE3gyeTJKpzVzrKNugH7PQBD4J5NwfD",
      "hJKa3eyGAfGw94YePmgC7kMpETyCUtGQ1xChnV85By388Z6px"
    ]
  },
  // "hpb": {
  //   "owners": [
  //     "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
  //     "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
  //     "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
  //     "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
  //   ]
  // },
  "hsk": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071"
    ]
  },
  "hydra": {
    "owners": [
      "HMaF9nmaCNua4vExqCTDb5iTfHYxdL6K8q",
      "HLGsesLe2g8cKBtiJaxqwFGXruN1QGJji2",
      "HLrTFYdmGNiUpgZLdzUsp21UdaQNh7E8Tb"
    ]
  },
  "hyperliquid": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421",
      "0xe12532a4cea82aac737a91b80be82d33eadb4c2b",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xe698de9a0c0e592f236a063451f34f0e6c000f55",
      "0x02e6f748644aeddcae70e39e70f596de33abf73f",
      "0x4517b5e9651577bdd2130807f2e8741311c95bab",
      "0xba0c6f04871984eb0503f83eec00f6af76603c51",
      "0x7642d3730563fbbad9de74cb6c8f74b7dc9a6af0"
    ]
  },
  "icon": {
    "owners": [
      "hx548ad28ef8d6caed7f27f6001fb7a654ad8cca40",
      "hx5130e85046609cda7c6f579c09946bcf6c86d81b",
      "hx46a0528308c53c8d3e40f17b08f2c3fcfafb94d6",
      "hxce12bc670be0e35dbb6ffb8935648d87fbd74154",
      "hxffd3f84a64d2673b8b7564dd5307d16624553a3e"
    ]
  },
  "icp": {
    "owners": [
      "8fe706db7b08f957a15199e07761039a7718937aabcc0fe48bc380a4daf9afb0",
      "8f079b740ca593e6741e8a552f06352d0e6c844f6fd75533e3bd575ec76cb147",
      "573a384c7d283958ca27961db4052e791f40b83693bb202e2424c22f4dc76f29",
      // "6463450788218283a2959d7cf4e1bfbaf422753e5c4596b593ed9d3f4cf20497"
    ]
  },
  "injective": {
    "owners": [
      "inj155svs6sgxe55rnvs6ghprtqu0mh69kehf6cfjm",
      "inj1s52g6m4h96lxyug2hejrqs6ffu26cuf5ym5mgq",
      "inj1jm068whkhkxk48gx80ppm2m0nwy677pruhs8mn",
      "inj1xunyznpjmj9jv5e2zwngp2qrzmulr2ggj3k6mw",
      "inj1n5ukn9q2r5vrgt6su0e6cvm5lyxe2cn9t4xu94",
      "inj10v2gu0vvdeuv8pexnl98lmyva4cq8jkahus3xq"
    ]
  },
  "interlay": {
    "owners": [
      "wd7oNzH5QHFCkwjRmAKXdkjyhcRmJ5QX1CTLB4M2FZSkcUFEd",
      "wdD7W7hCcbTpjdn5UTEeq1kBu1nbYX64U7Ajb9ugKmJeQsYz5",
      "wdBJgfJcLSTA5UFqo1xmUKP2PFyE6NYSYT8ar1b7Y9kQX9o1v",
      "wdBsn48nRwwjTcLLDo3cu58MgBRy2uMcAgTm6XeMLXHUU3aH7"
    ]
  },
  "iotex": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0x246a2ecd9626f9eda55fffbff5216ed417a904f5",
      "0x840760aed6bbd878c46c5850d3af0a61afcd09c8",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "islm": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x6596da8b65995d5feacff8c2936f0b7a2051b0d0",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "kadena": {
    "owners": [
      "k:0d584a4cbbfd9a4878d816512894e65918e54fae13df39a6f520fc90caea2fb0",
      "k:f857de8a2a882488235eda61d3f41c4a60591d7f8daec1299ec0f20426a4cc3f",
      "k:c1a3dabb95b06767db2ab85ed0be86133a15bfe3a80fa017cbb83216760a8181",
      "k:9fe89c0f4bc7d238d584c32595b10299728a476d19b6a2ccb3216015d44d6c2f"
    ]
  },
  "kardia": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "karura": {
    "owners": [
      "obmvFLKbtkyBSoSY4agQx1xCxVGts6yVS6QiwPrxevNxE7f",
      "tuu3fTXv7NwsVT9pyhsfxE9cKKXLYeSQ9VppW3wAWpBMM7B",
      "s75bGsFm6iHhyDUPhpWyb4drVx5C12Wk7M5gBV9YxaHdova",
      "sgAz73MGbHfr3huAnfwjLPvmxh1ipC8ySXLCEiwvVeEXeBn"
    ]
  },
  // kava runs a cosmos chain alongside its EVM; sumTokens routes a whole chain to
  // one helper, so only the EVM side is counted here (the kava1... addresses would
  // send every owner, including these, down the cosmos path and error out)
  "kava": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe"
    ]
  },
  "kaspa": {
    "owners": [
      "kaspa:qrelgny7sr3vahq69yykxx36m65gvmhryxrlwngfzgu8xkdslum2yxjp3ap8m"
    ]
  },
  "kintsugi": {
    "owners": [
      "a3aWepSsLfy67vUAAaKCiSnCj7G72feeTCgfKCBLivBWWTdFW",
      "a3fpmwrzYzBi6cWossEKuhnQvWcwH7LBv7Q4jHjzo83QJs1ys",
      "a3e1xVUQGqB3SSzaCRxSZ1RFQkoZpxnZzTMuz9RS1WVAR9BBL",
      "a3eb3tJaNLfcpb54dD3HymAahgGJmVbjcgh6EfUfot2EN2oJB"
    ]
  },
  "klaytn": {
    "owners": [
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "kroma": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "kusuma": {
    "owners": [
      "CspNJ5uJ9WcF6Nf6sJY9YRQL3dWZmKrMnmd2qY4BXMTGEgi",
      "JBwViD7cN8aw92NPnRjQYdbjQTm1SsKGWB38QC8PPFFfLuc",
      "DdCg75U3jH69QL1jDG7WybLxk9KLWM1gokBay77qng6dbhT",
      "GP83KcqTMTvmcngxWYNiBU5yb6JruFPcU2Hz5dLmq1MwqGs",
      "GxDS9nvxr3JuhH7jbPoTvoNu3qFPiR1qoCYW8s99N5JqhT5",
      "GS988ESnKUHMYixhAZJLJjQkpBEGRN3AdEJbY7CXxauxoQo",
      "J5VsgNemdBg2bfvHresAtBZdxE67WrS656Caup3MgsBE2y7",
      "ErJ8h2WUY35Eb1cDMTCZgnht2kT2gKdKeNnw21tDDmRxSXL",
      "HfQVohDHuXHr1Y9y3fZdNNANKhMHn4ndcVXaCN3rWW94hN7"
    ]
  },
  "linea": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "lisk": {
    "owners": [
      "lskqov47at3sqaaf9bg38kymku92rcdax7refhpk3",
      "lsko9dq4zcp7yu5fvr2owm672sxdpc5swapv3dbyk",
      "lskwqe5qassrz55474rux63537nwasf53va79hczs"
    ]
  },
  "lukso": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "manta_atlantic": {
    "owners": [
      "dfWrWfp3dJ7FNXyLCEW8gvmknvAyi9FTa5gFZeGUD7GaSbUXa",
      "dfcAdoEAqcKsME1yuXRFtBmxzKXoxaw12zPeyjq8HK8UEzgZ6",
      "dfaMpLqaZTKCh4VkE69NXVQoUZiSWSPP7LMWEbWZVhaEMH5hW",
      "dfavujfkexon5CaEesEDxFA8mVBBSyCYjZggV7ZoJ57JJAbVb"
    ]
  },
  "matchain": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "mantra": {
    "owners": [
      "mantra155svs6sgxe55rnvs6ghprtqu0mh69kehgc9fre"
    ]
  },
  "megaeth": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
    ]
  },
  "merlin": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x6596da8b65995d5feacff8c2936f0b7a2051b0d0",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "meter": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "metis": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "mode": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  // memecore, the EVM chain behind the "M" holdings
  "m": {
    "owners": [
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe"
    ]
  },
  "monad": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
    ]
  },
  "moonbeam": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "moonriver": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  // "naka": {
  //   "owners": [
  //     "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
  //     "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
  //     "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
  //   ]
  // },
  "near": {
    "owners": [
      "0d584a4cbbfd9a4878d816512894e65918e54fae13df39a6f520fc90caea2fb0",
      "f857de8a2a882488235eda61d3f41c4a60591d7f8daec1299ec0f20426a4cc3f",
      // "c1a3dabb95b06767db2ab85ed0be86133a15bfe3a80fa017cbb83216760a8181", // account was never created on near, the rpc rejects it with UNKNOWN_ACCOUNT
      "e10e284823bc0728f1850486fd4ccd5546249140e96823ac09f96b30363cd251",
      "bc02e51d5f4c03611ef28d8fdbdba01b237f5a870fad7670d0a17a1a14934b97",
      "9fe89c0f4bc7d238d584c32595b10299728a476d19b6a2ccb3216015d44d6c2f"
    ]
  },
  "neo": {
    "owners": [
      "AJN2SZJuF7j4mvKaMYAY9N8KsyD4j1fNdf",
      "AVZNcHPDYuDj9rJCUZuN3A8DirNk8QPBEr",
      "AZdusiiouLSqSEU19cccWNeZUXzsZEk2UB",
      "AeWW4GQRKhKZYuvXnMicsLFqnekdpSofk6",
      "AbtREY69Lm4mz71x7Rsnna53ig8zzXRrXK"
    ]
  },
  "neo3": {
    "owners": [
      "NTWC7Hh5VYMQ5K8YJbyCLbmJ4RhfQ1Ej64",
      "NY8VmiQ8if23Cr7Fe6xwXZ4a59JTVXHDCN",
      "NcSZPD4ToU3v1C8NPK13hibCnZcPEqHD1a",
      "NKvKqGs9yPGct37ybza71DsgLSPAKn34ko"
    ]
  },
  "neon_evm": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "neutron": {
    "owners": [
      "neutron155svs6sgxe55rnvs6ghprtqu0mh69keh8vx06y",
      "neutron1jm068whkhkxk48gx80ppm2m0nwy677prjpwpnv",
      "neutron1xunyznpjmj9jv5e2zwngp2qrzmulr2ggu8gun3",
      "neutron1n5ukn9q2r5vrgt6su0e6cvm5lyxe2cn99rc6d2"
    ]
  },
  "nibiru": {
    "owners": [
      "nibi155svs6sgxe55rnvs6ghprtqu0mh69keh5kt5fs",
      "nibi1jm068whkhkxk48gx80ppm2m0nwy677prpmr6qc",
      "nibi1xunyznpjmj9jv5e2zwngp2qrzmulr2gg0a98q9",
      "nibi1n5ukn9q2r5vrgt6su0e6cvm5lyxe2cn9ke4p77"
    ]
  },
  // "nuls": {
  //   "owners": [
  //     "NULSd6Hge2GxNKwYRxxvnQynMK2gKt5YAVANR",
  //     "NULSd6Hgd9SJyzE6cmFmPQQ6VcpcQPLvbM4K2",
  //     "NULSd6HgdY5zjfxhHhQMyGnJmxZREDxr8Zhh1"
  //   ]
  // },
  "oas": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "oasis": {
    "owners": [
      "oasis1qppfyeugxmxdx5m4gpasg4xqg296zcdndy0k2zsg",
      "oasis1qqz86qv538ff9y4exy6g3j724mq68wj7pu55rgwt",
      "oasis1qp8f5gh8zgad5t47hc40ayw37ptcszrtsq6eh5de",
      "oasis1qqvzwa6ng59mhqv04txhqw3wewmrd2gh0g9nqvap"
    ]
  },
  "okexchain": {
    "owners": [
      //     "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      //     "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      //     "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      //     "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "ontology": {
    "owners": [
      "AJN2SZJuF7j4mvKaMYAY9N8KsyD4j1fNdf",
      "AVZNcHPDYuDj9rJCUZuN3A8DirNk8QPBEr",
      "AWGrHN1DUAo6Ao3yTHu4tUHZonPNAy9ZmU",
      "AM1te97HdmaereEMgtLg7YvfUP624Ra4iF",
      "ASPPqj8yCcCV2sWHQZwsYfWZS2FMfd3PF7",
      "AZdusiiouLSqSEU19cccWNeZUXzsZEk2UB",
      "AeWW4GQRKhKZYuvXnMicsLFqnekdpSofk6",
      "AbtREY69Lm4mz71x7Rsnna53ig8zzXRrXK"
    ]
  },
  "op_bnb": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  // "orai": {
  //   "owners": [
  //     "orai155svs6sgxe55rnvs6ghprtqu0mh69kehsqewps",
  //     "orai1jm068whkhkxk48gx80ppm2m0nwy677pr9d3qgc",
  //     "orai1xunyznpjmj9jv5e2zwngp2qrzmulr2ggtthag9",
  //     "orai1n5ukn9q2r5vrgt6su0e6cvm5lyxe2cn9j08mk7"
  //   ]
  // },
  "osmosis": {
    "owners": [
      "osmo155svs6sgxe55rnvs6ghprtqu0mh69kehtguak3",
      "osmo1jm068whkhkxk48gx80ppm2m0nwy677pr795nle",
      "osmo1xunyznpjmj9jv5e2zwngp2qrzmulr2ggsrjwly",
      "osmo1n5ukn9q2r5vrgt6su0e6cvm5lyxe2cn9f8zgpl"
    ]
  },
  "parallel": {
    "owners": [
      "DVhKTLv9mkh42BZRKJTmWRjlT64T3zmm9SD8kMrqL7A",
      "-FfeiiqIJIgjXtph0_QcSmBZHX-NrsEpnsDyBCakzD8",
      "waPau5WwZ2fbKrhe0L6GEzoVv-OoD6AXy7gyFnYKgYE"
    ]
  },
  "peaq": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071"
    ]
  },
  /*
  "persistence": {
    "owners": [
      "persistence155svs6sgxe55rnvs6ghprtqu0mh69kehdlf7w8",
      "persistence1jm068whkhkxk48gx80ppm2m0nwy677prcjps80",
      "persistence1xunyznpjmj9jv5e2zwngp2qrzmulr2ggk58d8j",
      "persistence1n5ukn9q2r5vrgt6su0e6cvm5lyxe2cn90shtef"
    ]
  },
  */
  "plasma": {
    "owners": [
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x603162847ead68a883f9595fe5981dfd1d545a53",
      "0x4c6158236fe1ac71ca8c00b64864ad6d7eb0bfb4"
    ]
  },
  "plume_mainnet": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071"
    ]
  },
  "pokt": {
    "owners": [
      "ab04976668dd739f34df43e912d20dc487ac85d2",
      "63755480647460bf0a5865caa76361d106bddf24",
      "bd6cbae77b9016b4b932805485a1c7be77e5a059"
    ]
  },
  "polkadex": {
    "owners": [
      "esm4teFDTrvy4VJ8msKTQmAywumeinGjzsrFzmTEB5FBiiekE",
      "esrP1mfLgB9b3BLnVAEac2BC9K8UyDxHTnZfQs1tFH75X81FT",
      "espaCKGkQ28vP1pYoixhFKp2dZK7X5QfY8XWfihKTfYqdQFGd",
      "esq9Hi6vVXdVm9u3EW3Yg5ZMvUmrTcDqAMrgvEkZG35uaJ6tp"
    ]
  },
  "polygon_zkevm": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "proton": {
    "owners": [
      "gatedeposit",
      "gateiocold"
    ]
  },
  "qubic": {
    "owners": [
      "BYBYFUMBVLPUCANXEXTSKVMGFCJBMTLPPOFVPNSATABMWDGTMFXPLZLBCXJL"
    ]
  },
  "radixdlt": {
    "owners": [
      "account_rdx16y5vw2latcyn7h2leujsc0th2junpgxnafx0aqrher4yw7pmnmfyx8",
      "account_rdx16xkm9wvwcwq0q8ly6hm6m86s90zcqxeexhnzn8l9jkgtk3t8z7j2yz",
      "account_rdx169r653rp86kepz28wrzlxzy6ll2use5jmew5rz9h24uyj9cjqtl38n"
    ]
  },
  "reef": {
    "owners": [
      "5CNChyk2fnVgVSZDLAVVFb4QBTMGm6WfuQvseBG6hj8xWzKP",
      "5HgKqPsEz17fBVCvd5cgWbGbapBXCn48p8LHjjvAub2kvVyd",
      "5FsWP1GxpzT11xyFBojKpE75pzp54ESDA6BYbRMPJ2nsCZE5",
      "5GSbmqT4LV2PA3TfxtakZySNkTZ1b3bqPRMo7UbBfZrp6d8k"
    ]
  },
  "rei": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "rollux": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "ronin": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      // "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      // "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      // "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "rsk": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "rvn": {
    "owners": [
      "RQLJqxjLPzB6Rb2hKb7bHbACFNhpq11zhv",
      "RP2wM3JQEHQ8frgSnydDdkiGSzWscgUihs",
      "RS6RHc3BR9F9Jat21DTkyXZ6Nm5VrLUKxt",
      "RD2y1DJ97gAoMcDdnMxZpbAV317MvAuu8A",
      "REJo55LKJ8UV9H8F2wVncBcWVULwtsoiKn",
      "RPcWwibXTyz1BMM58P9FWXTDDfZExE78SG"
    ]
  },
  "saga": {
    "owners": [
      "saga155svs6sgxe55rnvs6ghprtqu0mh69kehaqkl89",
      "saga1xunyznpjmj9jv5e2zwngp2qrzmulr2ggxtcvws",
    ]
  },
  "secret": {
    "owners": [
      "secret155svs6sgxe55rnvs6ghprtqu0mh69kehpkmyal",
      "secret1jm068whkhkxk48gx80ppm2m0nwy677pr5mn25h",
      "secret1xunyznpjmj9jv5e2zwngp2qrzmulr2gg6a4h52",
      "secret1n5ukn9q2r5vrgt6su0e6cvm5lyxe2cn9re9323"
    ]
  },
  "shibarium": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "shiden": {
    "owners": [
      "WEo9Gi7T28niGb3pTwcHFDgGW4PjKDQvcS1stTxa68v73nQ",
      "bYvGgqKmEkmQKEm7P4oYFRsfrteAzksqKqRyT82mx2iWSZt",
      "Zk6pJF3cE67Eo15g7BSqtGMv3XC2T8xBHggq8ZFAPnpnpnY",
      "aKCD8R97ifVNsVWTC2sbdbeqWG8ZGJaQcrwMBo3XvrmgR4N"
    ]
  },
  "somnia": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe"
    ]
  },
  "sonic": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071"
    ]
  },
  // "songbird": {
  //   "owners": [
  //     "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
  //     "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
  //     "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
  //     "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
  //   ]
  // },
  "sora": {
    "owners": [
      "cnRnnKrqCX9TEZvCgVuiXbPbE1jmA3R55W6cLeKC43U8nVoma",
      "cnX6uTGxQqN5DFxrPnpqirPoRR6bQV6cYQp1kjsr8FL2au8KM",
      "cnVJ5ztN8gMQZ6SciMYxNA2dufHDxLYzckms1bZHLdmnhBbm7",
      "cnVsBPiYEBqywEX798donumyCajxtsNAEz73G7cX91Jre5TfS"
    ]
  },
  "stafi": {
    "owners": [
      "313h29qADPFh49f1QT8xwmD3xnCoZ4fDkijz797UWv4EKqmx",
      "36Mp9ZxNXbsfkCJihNGACmRFN933zkCgfS9QChmYimx2jPEb",
      "34YzhBN6NbD1ag53G6NoWQFjcKfbrCam1Pzf4PCm7Di91dtJ",
      "358661YBt5nPikZU3BEEG9b2XnQYP1kPEjAuaSSZUkn5uMJq"
    ]
  },
  "stable": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071"
    ]
  },
  "starcoin": {
    "owners": [
      "0x5aeae9cbf49070dc93aed2f16b99012a",
      "0xd126d715c5df145eee58f4f4f6217898",
      "0xc2cb026e3e9b55a6613c10cc90904a40"
    ]
  },
  "stellar": {
    "owners": [
      "GBC6NRTTQLRCABQHIR5J4R4YDJWFWRAO4ZRQIM2SVI5GSIZ2HZ42RINW",
      "GBJ746LVE2LFZ5OA2QEQUE35QHHI3OXZ75RH4USXY2GBFAKCBKQG3HKU",
      "GCLP5OZ4SFU4X2MD4BGZKC7FFJY3NGM3Y6TVULOWLUNNWHEFNUJGAW5Y",
      "GCE2HXJTGSI66KBPEVQYFU7N4KWAGRIG4TJPZTPWRGVSH2MZCC4EAY63",
      // "GBOL3FQURYYBAPWMAGMY5IS3ZFQRYOLBANZTVGGFL5MAN545QB5NAEUT"
    ]
  },
  "sui": {
    "owners": [
      "0x62f36b79d7ea8ae189491854edd9318b29c75346792177b230a95f333ffa53ad",
      "0x7ce04f66dca33c786c7375f73c4f7459e16b8a80cbbdd055e3782b3e176fa3d3",
      "0x019b848f4511b354c314a4e5c1a40dbc247fe5d29c6bcb3495badb01751d549a",
      "0x6edd3be944aeaa90f86f95008b852308e5ab48dc6d2df756e92e11c1ec73b8c0"
    ]
  },
  // story protocol, the chain behind the "IP"/DATA holdings
  "sty": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
    ]
  },
  "supra": {
    "owners": [
      "0x0cf869189c785beaaad2f5c636ced4805aeae9cbf49070dc93aed2f16b99012a",
      "0x92db577132c7e9540bbedbff16f81c46cf2f5a81ba4bba3f53f4ca5c0322a77c"
    ]
  },
  "syscoin": {
    "owners": [
      "ScM7oHdCXXZistSxPr7YjxyZ8tUf3HG8c2",
      "Sb3kJNCGMpnm8A6hsEdB68XdLWHhkXietE",
      "SSKc2QEBRfs7baYW7CVk4ZRsNz7n28P2j3",
      "SbdKu3VPbXNddemLCe9CxuGa7BL538hBCx"
    ]
  },
  "tara": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "telos": {
    "owners": [
      "gateioiotlos"
    ]
  },
  // "tenet": {
  //   "owners": [
  //     "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
  //     "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
  //     "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
  //     "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
  //   ]
  // },
  "terra": {
    "owners": [
      "terra155svs6sgxe55rnvs6ghprtqu0mh69keh9h4dzr",
      "terra1f62zqvvm6y2vlp6rhn94k9spsuqmh727twq8e4",
      "terra1jm068whkhkxk48gx80ppm2m0nwy677prs6artt",
      "terra1xunyznpjmj9jv5e2zwngp2qrzmulr2gg7um7tk",
      "terra1n5ukn9q2r5vrgt6su0e6cvm5lyxe2cn98ctc4d"
    ]
  },
  "tezos": {
    "owners": [
      "tz1hjem5Rpf4KAVbwMLJet75TDb8HjAKnTYk",
      "KT18yTsDxUbVrenxZsbFSx6Ai72hRHod9pHV",
      "tz1RRVLD5LEu8iaoTMGc5L1NiyiEGuSUtAwX",
      "KT1PuUGWvCypTrNu7yweWCzpX6zyuy6nq6Wu",
      "tz1fw6VKhBZ8N7HAvCwvXSkTvQ7YcUk3w9AK",
      "tz1fydt3ABnDwzvP48214yVLAkGhSyvydBDw"
    ]
  },
  "theta": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0x246a2ecd9626f9eda55fffbff5216ed417a904f5",
      "0x840760aed6bbd878c46c5850d3af0a61afcd09c8",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421",
      "0x7793cd85c11a924478d358d49b05b37e91b5810f"
    ]
  },
  "thorchain": {
    "owners": [
      "thor155svs6sgxe55rnvs6ghprtqu0mh69keh95kk4u",
      "thor1jm068whkhkxk48gx80ppm2m0nwy677prse7cu5",
      "thor1xunyznpjmj9jv5e2zwngp2qrzmulr2gg7lc9uf",
      "thor1n5ukn9q2r5vrgt6su0e6cvm5lyxe2cn98mgrzj"
    ]
  },
  "thundercore": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "tomochain": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x6596da8b65995d5feacff8c2936f0b7a2051b0d0",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0x246a2ecd9626f9eda55fffbff5216ed417a904f5",
      "0x840760aed6bbd878c46c5850d3af0a61afcd09c8",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "ton": {
    "owners": [
      "0:3addd84bf73267312a477049fd9b8db761bf39c585c150f8e6f9451347af2b6c",
      "0:09c592c5b17a555c1ace781f38303e5a115978f57cf22773b280d14028e7dd92",
      "0:16ea6a34f0d704b6fac9b7592e003f6f28ae5d1a8a6ba9d1650e4dd30ab8eada",
      "EQAbhMWosoxeoXTJi9Tlw09MEjPVvdJe9j0nC6K6ro0d1oL-",
      "EQCAZ9RKpYqjaD30mg9FL0eP3TE03jmq1Mn0SlfPrkBgBPed",
      "UQDQSAWWKRBUm0VnUrny-9Ni_deobis0aC6XpEtalxxl_eUa",
      "UQCalNyv57ob7KK1r7nsVaY4VivZu712RTlqiEYAffoM3kJ-",
      "EQC0lrj3O0af8GotieYsTXChA_wijIIVN7Sd_wkgYLwoH07q",
      "0:49e7838ee420b32591abf09335187e164acf1a9d8fda1d2d43fb106ad55b4433",
      "UQB_TpoybtDzJ9Iy10b5bB4evodZZDa7-k2eDaV7CFa_9Cfv",
    ],
    // default TON whitelist + EVAA (EVAA Protocol), held in Gate's TON reserve wallet UQDQSAWW...
    tokens: [...defaultTokens.ton, 'EQBKMfjX_a_dsOLm-juxyVZytFP7_KKnzGv6J01kGc72gVBp'],
  },
  "umee": {
    "owners": [
      "umee155svs6sgxe55rnvs6ghprtqu0mh69keh39jjy3",
      "umee1jm068whkhkxk48gx80ppm2m0nwy677pryg6ude",
      "umee1xunyznpjmj9jv5e2zwngp2qrzmulr2gg2wupdy",
      "umee1n5ukn9q2r5vrgt6su0e6cvm5lyxe2cn9n2v8nl"
    ]
  },
  "vana": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "vechain": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0x246a2ecd9626f9eda55fffbff5216ed417a904f5",
      "0x840760aed6bbd878c46c5850d3af0a61afcd09c8",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "velas": {
    "owners": [
      "u6PJ8DtQuPFnfmwHbGFULQ4u4EgjDiyYKjVEsynXq2w",
      "HiRpdAZifEsZGdzQ5Xo5wcnaH3D2Jj9SoNsUzcYNK78J",
      "E2tbmDk29G6jHdrgwHC6kXGFfDsyrXUyWjD3e3ZB4oNp"
    ]
  },
  "venom": {
    "owners": [
      "0:9f4fb4d07e97542c2200672b2819c1c3987c48a353c655858ba525c7e51bbfc7",
      "0:595972816072851da891322300897c5e71255d2f2dbd1ca721568b6ac1e761db",
      "0:c6c2f45369f7a281ed9771fcb2dc62863a2625e963074159af527169e470de29"
    ]
  },
  "vinu": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "vite": {
    "owners": [
      "vite_f262f48ec1097880c83aa079dfb0baef5e68c4ff6c0b807b0a"
    ]
  },
  "wc": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071"
    ]
  },
  "waves": {
    "owners": [
      "3P7LZSuVDv5pQS7NSCE1LyGCbQihzk1fQ2r",
      "3PJL6FBmbQrYpvtWjRJEETAF7ngZ1cB4Hcj",
      "3PMb9uuJm5VB9VUzNLhZGScEK8m7zGwDED3"
    ]
  },
  "wax": {
    "owners": [
      "gateioiowaxp"
    ]
  },
  "wemix": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "xai": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe"
    ]
  },
  "xdc": {
    "owners": [
      "0x0D0707963952f2fBA59dD06f2b425ace40b492Fe",
      "0x1C4b70a3968436B9A0a9cf5205c787eb81Bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "xlayer": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071"
    ]
  },
  "xpla": {
    "owners": [
      "xpla155svs6sgxe55rnvs6ghprtqu0mh69keha5h3ts",
      "xpla1jm068whkhkxk48gx80ppm2m0nwy677prgellzc",
      "xpla1xunyznpjmj9jv5e2zwngp2qrzmulr2ggxlezz9",
      "xpla1n5ukn9q2r5vrgt6su0e6cvm5lyxe2cn9lmfyu7"
    ]
  },
  "zeta": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421",
      "0xcf6f5ec73942314c3ec864202b40dcbb1f9477a0"
    ]
  },
  "zilliqa": {
    "owners": [
      "zil1e9k0rdjgh0khx06veut6ghwkggue6snmrlyg4w",
      "zil1melkmjzv6v784dlk30rhx2ck4zccqpprsdd3jt",
      "zil12zn46cppzsg0thgn7e66ugjd3c25hcl0acjaud",
      "zil1jcmadzrm6w49gegqw94esdkyhfq75y4fxl9wrv",
      "zil12acrew80f00m4v3cs4hw9yawx7m74fwdwtmdj5",
      "zil1ezptzyd8tsxx2l79qlqyl07d9nycfur3wgesc7", // = 0xc882b111a75c0c657fc507c04fbfcd2cc984f071
      "zil1p5rs093e2te0hfva6phjksj6eeqtfyh70mhnw4", // = 0x0d0707963952f2fba59dd06f2b425ace40b492fe
    ]
  },
  "zircuit": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "zkfair": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x6596da8b65995d5feacff8c2936f0b7a2051b0d0",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xc882b111a75c0c657fc507c04fbfcd2cc984f071",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "zklink": {
    "owners": [
      "0x0d0707963952f2fba59dd06f2b425ace40b492fe",
      "0x85faa6c1f2450b9caea300838981c2e6e120c35c",
      "0x1c4b70a3968436b9a0a9cf5205c787eb81bb558c",
      "0xffeb0f61871acdb4838dfc6d5082f063e738e421"
    ]
  },
  "zcash": {
    "owners": [
      "t1NuCztsAfdTWfuowWCKneUPDys5S4puiBW",
      "t1XdMGrqFbnPACVN9GETDg3UywPFMqQbU8E",
      "t1agqDRa2neEAqDZiUUHm1pKos9oywbRQLW",
      "t1MdNw2pzVB9ptEuLFcnZrswCXPqr5GdoS4",
      "t1e6zBQSDrZ51qygj31EFkqz3zEmWAZAZHd",
      "t1YvimnGBmVA7xDiPnqwbKsvujmSJz4X5m2",
    ]
  },
  "zigchain": {
    "owners": [
      "zig155svs6sgxe55rnvs6ghprtqu0mh69kehze2lzt",
      "zig1xunyznpjmj9jv5e2zwngp2qrzmulr2ggejyvt7",
    ]
  },
  kusama: {
    owners: [
      "J5VsgNemdBg2bfvHresAtBZdxE67WrS656Caup3MgsBE2y7",
      "CspNJ5uJ9WcF6Nf6sJY9YRQL3dWZmKrMnmd2qY4BXMTGEgi",
      "GBzEM8vBsKn6UXRvBaDD4JaknUJrHPVNCngvHPooibjivdk",
    ]
  },
  initia: {
    owners: [
      "init1xunyznpjmj9jv5e2zwngp2qrzmulr2ggkwpdz5",
      "init155svs6sgxe55rnvs6ghprtqu0mh69kehd907tp",
    ]
  },
  robinhood: {
    owners: ['0xc882b111a75c0c657fc507c04fbfcd2cc984f071', '0x0d0707963952f2fba59dd06f2b425ace40b492fe'],
  }
};

// remove chains w/o historical tvl
const unsupportedChains = ['aeternity', 'beam', 'binance', 'bitchain', 'bone', 'callisto', 'clv', 'concordium', 'cmp', 'defichain', 'edg', 'elastos', 'elys', 'equilibrium', 'findora', 'flow', 'fusion', 'heiko', 'hydra', 'icon', 'interlay', 'karura', 'kintsugi', 'kusuma', 'manta_atlantic', 'lisk', 'neo', 'nibiru', 'parallel', 'pokt', 'polkadex', 'reef', 'rvn', 'shiden', 'sora', 'stafi', 'starcoin', 'syscoin', 'telos', 'velas', 'venom', 'vite', 'waves', 'wax', 'secret', 'etn', 'zkfair', 'acala', 'harmony',
  'vinu', 'rollux', 'aelf', 'ailayer', 'archway',
]

unsupportedChains.forEach(chain => delete config[chain]);

/**
 * Gate Earn: reserves put to work rather than sitting liquid in the hot wallets.
 *
 * Two kinds of holdings, both invisible to the plain balance lookups above:
 *  - L1 native staking (delegated/bonded stake) - pulled via stakingHelper.
 *  - yield-bearing receipt tokens (Aave aTokens, Compound cTokens, Spark/Sky
 *    savings wrappers) - the underlying is in the protocol, so the CEX token
 *    list only sees the receipt if it is listed explicitly.
 *
 * Chains where staking does NOT move the balance out of the account (cardano,
 * algorand) are deliberately absent: cexExports already counts those in full,
 * so adding them here would double-count.
 */
const earnStakers = {
  celestia: ['celestia10v2gu0vvdeuv8pexnl98lmyva4cq8jkavlk9w4'],
  cosmos: ['cosmos10v2gu0vvdeuv8pexnl98lmyva4cq8jkaa4845c', 'cosmos18njk2lz5q7juryvzgyly2qxetuwqadxzt9vc92'],
  injective: ['inj10v2gu0vvdeuv8pexnl98lmyva4cq8jkahus3xq', 'inj18njk2lz5q7juryvzgyly2qxetuwqadxzpvmuhj'],
  dydx: ['dydx10v2gu0vvdeuv8pexnl98lmyva4cq8jka5vf350'],
  // stake migrated on 2026-10-21, the previous stakers (0x6edd3b…, 0xf15b7d…) are empty since
  sui: ['0xbaae485e643532b4597f5ef9018103191452cc5c49ad7a3f5c59d9272c75ba69', '0x01d36202955b7fab73aa379a663cf01c5dbde020af040876b1bf9311446673e7'],
}

/**
 * Earn addresses whose *whole* balance is reported by the earn exports below, so
 * cexExports must not look at them too.
 *
 * These are chains where staking leaves the tokens in the account (aleo, neo3,
 * cardano, algorand, starknet) or where the position is a receipt/LST the earn
 * side prices directly (solana gtSOL). Listing an address here removes it from
 * the plain-balance config, which keeps the earn export the single source of
 * truth instead of both sides counting the same tokens.
 */
const earnOnlyOwners = {
  starknet: ['0x003cb9938085c5b9f15a02c46ec8eadfe9c418ba49290c02d77187fb0d5f142a'],
  aleo: [
    'aleo18lpsmdx0hzwhw6ejaad5j8hjngwddyn0ap8ws8cr0z7gls4k4s9qz5ww07',
    'aleo10rh5ssy6d30nmujwjl6643kzyp2ckvhj6jhl9e4tefttw58hmgyq2kntqg',
  ],
  neo3: ['NKvKqGs9yPGct37ybza71DsgLSPAKn34ko'],
  cardano: [
    'addr1q9lqxlvk2dk8sffhr56gc4c4lckpv56l4r7wwh474caywurve9ssnt966vmezsfsppfm5sxgu5sqxacp8t7kpjzp9yxqn24ckj',
    'addr1qyxuqrcjfyyz99yx4s307x33tu45944j607cywzvh3ykxw8c0cqknc77ed7uu7v465ufhkuu73ve6x7r9emq8vfkhxts23pyk4',
  ],
  algorand: ['4EHCQSBDXQDSR4MFASDP2TGNKVDCJEKA5FUCHLAJ7FVTANR42JISNPV6UU', 'XQBOKHK7JQBWCHXSRWH5XW5ADMRX6WUHB6WXM4GQUF5BUFETJOLX7AMJRI'],
  solana: ['DevD35PrcsJfg9CwpypmrD7GsYMRQpZQx6rfeSbkVtFp'],
}

Object.entries(earnOnlyOwners).forEach(([chain, owners]) => {
  const cfg = config[chain]
  if (!cfg?.owners) return
  const drop = new Set(owners.map(i => i.toLowerCase()))
  cfg.owners = cfg.owners.filter(owner => !drop.has(owner.toLowerCase()))
  if (!cfg.owners.length) delete config[chain]
})

// delegation pools have to be named explicitly - a delegator's stake is stored
// per-pool, there is no "list my pools" view on chain
const aptosDelegators = [
  {
    owner: '0x664208180d23956463ab9bf0a8f2a8f095bca2e27ac9c60623a4e22e78456d3f',
    pools: ['0xdb5247f859ce63dbe8940cf8773be722a60dcc594a8be9aca4b76abceb251b8e'],
  },
  {
    owner: '0x4c3badbfdfe003ab15c753efd24f32866c13451d468983c17cbb0d77e880b792',
    pools: ['0xdb5247f859ce63dbe8940cf8773be722a60dcc594a8be9aca4b76abceb251b8e'],
  },
]

const nearDelegators = [
  {
    owner: 'e10e284823bc0728f1850486fd4ccd5546249140e96823ac09f96b30363cd251',
    pools: ['gtnode-0.poolv1.near'],
  },
  {
    owner: 'bc02e51d5f4c03611ef28d8fdbdba01b237f5a870fad7670d0a17a1a14934b97',
    pools: ['gtnode-0.poolv1.near'],
  },
]

// bittensor coldkey as a 32-byte pubkey (SS58 5H9nqVMLfYWN6MiiCLrWjR1ADjR7V7FcBEenBY66NiHeKucE)
const bittensorColdkeys = ['e10e284823bc0728f1850486fd4ccd5546249140e96823ac09f96b30363cd251']

// conflux stakes into a separate staking-balance slot, so the cex config's plain
// balance lookup misses it entirely
const confluxStakers = ['cfx:aam0nuzv9bu14e68xb390bjcc3t6du0bn2tcy8rde0']

// Gate stakes SOL through its own liquid-staking token rather than native stake
// accounts, so the position shows up as a gtSOL balance.
const solanaLsts = {
  owners: ['DevD35PrcsJfg9CwpypmrD7GsYMRQpZQx6rfeSbkVtFp'],
  tokens: ['gateMurAxe4YFoUR6J63gXGKtkbTfdkMdLjZrCmThFP'], // gtSOL
}

// kava's cosmos-side owners, counted by the earn export rather than `config.kava`
const kavaCosmosOwners = [
  'kava155svs6sgxe55rnvs6ghprtqu0mh69kehlxmsky',
  'kava1jm068whkhkxk48gx80ppm2m0nwy677pr2tn7lv',
  'kava1hpcfdtv84srdq7n9a7mhnnmd3jwuda97n3fcu4',
  'kava19yhugy8qzps8rur4mnp6tnz8w6nh7qrqu7l49x',
  'kava1xunyznpjmj9jv5e2zwngp2qrzmulr2ggyd4rl3',
  'kava1n5ukn9q2r5vrgt6su0e6cvm5lyxe2cn9af99p2',
]

// receipt tokens per chain, discovered by enumerating the earn addresses' holdings
const earnReceiptTokens = {
  ethereum: {
    owners: [
      '0xa10eca918c71806ac55083d8ac942d4674b0f9ef',
      '0xb11c93f04bb7cc8d2d4aba47fcf73170bcea940d',
      '0x68cdf5d77e75515edf7aa564d36fe3cbe751226e',
      '0x444c55075086f531a1c02730f41c46b9bbb00a39',
      '0x356b9e62b20f4666e914fb99a9f651e5574f2bf7',
      '0x8cd6437feaeb1a3a0cd65a16de2ad26bff1f5e43',
      '0xC453E33Ae2d465d36fEA462BfE810cD6ab408916',
      "0xba622437b70d86EADd6F2f5fB7A5124270c35705",
      '0x7cce98e315e406a8946acce9768093d37a90372b', // Compound V3 Institutional USDC supplier
      '0xFeBF3D13f88B613441B85519A7101dF0b6b41C89', // Aave V3 USDT supplier
      '0x0b96F5A83F210181795cd4C63FFC00604ae207ff', // Aave V3 USDT supplier
    ],
    tokens: [
      '0x23878914efe38d27c4d67ab83ed1b93a74d4086a', // aEthUSDT (Aave v3)
      '0x4da27a545c0c5b758a6ba100e3a049001de870f5', // stkAAVE
      '0xBc65ad17c5C0a2A4D159fa5a503f4992c7B545FE', // sUSDC 
      '0xe2e7a17dFf93280dec073C995595155283e3C372', // spUSDT  (Spark savings USDT)
      '0x23f5E9c35820f4baB695Ac1F19c203cC3f8e1e11', // skyMoneyUsdtSavings
      '0xE1753F2e00940cC31213dd92013cF019DFE4ca1d', // sGHO   (Aave savings GHO)
      '0xC02aB1A5eaA8d1B114EF786D9bde108cD4364359', // spUSDS (Spark savings USDS)
      '0xe7df13b8e3d6740fe17cbe928c7334243d86c92f', // spUSDT
      '0x207158a267CBD2598BB3d611D8CBdEE2709F2F8C', // ciUSDCv3 (Compound V3 Institutional USDC)
    ],
  },
  arbitrum: {
    owners: [
      '0xc7adfda3aa8525fea8fed6a02134297ffaca3463',
      '0x44b28845422204c81bfe0687f0a987a444c14e67',
      '0x45b48b43a410b6374a16176acef0b72d41a56996',
    ],
    tokens: [
      '0xd98Be00b5D27fc98112BdE293e487f8D4cA57d07', // cUSDTv3 (Compound v3)
      '0x9c4ec768c28520B50860ea7a15bd7213a9fF58bf', // cUSDCv3 (Compound v3)
      '0x724dc807b04555b71ed48a6896b6F41593b8C637', // aArbUSDC (Aave v3)
    ],
  },
  avax: {
    owners: [
      '0xba7946e3aeffe2145e68cd227f113e0038d43d9b',
      '0xb05ebe4b470c4fbc0a5f4a6293741c7985c6a016',
      '0x20ddf011b00e6f134ae10bdb73146500a69c453e',
    ],
    tokens: [
      '0x6ab707Aca953eDAeFBc4fD23bA73294241490620', // aAvaUSDT (Aave v3)
      '0x625E7708f30cA75bfd92586e17077590C60eb4cD', // aAvaUSDC (Aave v3)
      '0x28B3a8fb53B741A8Fd78c0fb9A6B2393d896a43d', // spUSDC   (Spark savings USDC)
    ],
  },
  plasma: {
    owners: [
      '0x603162847ead68a883f9595fe5981dfd1d545a53',
      '0x4c6158236fe1ac71ca8c00b64864ad6d7eb0bfb4',
    ],
    tokens: [
      ADDRESSES.corn.USDT0, // USDT0
      ADDRESSES.plasma.WXPL, // WXPL
      '0x5d72a9d9a9510cd8cbdba12ac62593a58930a948', // aPlaUSDT0 (Aave v3)
    ],
  },
}

// receipt-token owners are handled by the earn exports, so drop them from the plain
// balance config - otherwise both sides count the same addresses
Object.entries(earnReceiptTokens).forEach(([chain, { owners }]) => {
  const cfg = config[chain]
  if (!cfg?.owners) return
  const drop = new Set(owners.map(i => i.toLowerCase()))
  cfg.owners = cfg.owners.filter(owner => !drop.has(owner.toLowerCase()))
  if (!cfg.owners.length) delete config[chain]
})

const stakedEthTvl = getStakedEthTVL({
  withdrawalAddresses: [
    '0x287a66c7d9cba7504e90fa638911d74c4dc6a147', '0xbcf03ce48091e6b820a7c33e166e5d0109d8e712', '0x7a3f9b7120386249528c93e5eb373b78e54d5ba9',
    '0xD6A8047940a1F71df5f809919c10D9Ba0A88786e',
    '0xB04B2B81f65baCc8f29F411A1344f78Bff7A36A2',
  ], sleepTime: 20_000, size: 200, proxy: true
})

// Aave V4 positions live on the Spoke rather than as ERC-20 aTokens,
// so supplied balances are read directly from the Spoke contract.
const AAVE_V4_SPOKE_ETHEREUM = '0x94e7A5dCbE816e498b89aB752661904E2F56c485'
const AAVE_V4_SUPPLIED_ABI = 'function getUserSuppliedAssets(uint256 reserveId, address user) view returns (uint256)'
const aaveV4Supplies = {
  ethereum: [
    {
      spoke: AAVE_V4_SPOKE_ETHEREUM,
      reserveId: 11,
      underlying: ADDRESSES.ethereum.USDG,
      owners: [
        '0xe8bf78018d5cfa419f3e96fd159d8ee66906230c', // Aave V4 USDG supplier
      ],
    },
    {
      spoke: AAVE_V4_SPOKE_ETHEREUM,
      reserveId: 7,
      underlying: ADDRESSES.ethereum.USDC,
      owners: [
        '0x1FE4b8D90a1C7848FCcc189b23f5D318b98BDc90', // Aave V4 USDC supplier
      ],
    },
    {
      spoke: AAVE_V4_SPOKE_ETHEREUM,
      reserveId: 8,
      underlying: ADDRESSES.ethereum.USDT,
      owners: [
        '0xC5302ab647Bb3b5ebf2A07aCDA03dB352C5E4Bff', // Aave V4 USDT supplier
      ],
    },
  ],
}

// mergeExports sums the *returned* balances, so every tvl has to hand them back
const earnTvl = fn => async (api) => {
  await fn(api)
  return api.getBalances()
}

const gateEarnTvl = {
  ethereum: {
    tvl: earnTvl(async (api) => {
      await stakedEthTvl(api)
      await unwrapDolomiteDeposits({
        api, owners: [
          '0x37E1BF9Ab62E523f358daFacA86151519F0a2f8D',
          '0xe39BA3F5BCbF0eF7ED31A07e799B8D2010c885CF',
        ],
      })
      const aaveV4Calls = aaveV4Supplies.ethereum.flatMap(({ spoke, reserveId, underlying, owners }) =>
        owners.map((owner) => ({ target: spoke, params: [reserveId, owner], underlying }))
      )
      const aaveV4Supplied = await api.multiCall({
        abi: AAVE_V4_SUPPLIED_ABI,
        calls: aaveV4Calls.map(({ target, params }) => ({ target, params })),
      })
      aaveV4Calls.forEach(({ underlying }, i) => api.add(underlying.toLowerCase(), aaveV4Supplied[i]))
      await api.sumTokens(earnReceiptTokens.ethereum)
    }),
  },
  aptos: { tvl: earnTvl(api => aptosStaked(api, aptosDelegators)) },
  sui: { tvl: earnTvl(api => suiStaked(api, earnStakers.sui)) },
  near: { tvl: earnTvl(api => nearStaked(api, nearDelegators)) },
  bittensor: { tvl: earnTvl(api => bittensorStaked(api, bittensorColdkeys)) },
  conflux: { tvl: earnTvl(api => confluxStaked(api, confluxStakers)) },
  solana: { tvl: earnTvl(api => solanaSumTokens({ api, ...solanaLsts })) },
  cardano: { tvl: earnTvl(api => cardanoStaked(api, earnOnlyOwners.cardano)) },
  algorand: { tvl: earnTvl(api => algorandStaked(api, earnOnlyOwners.algorand)) },
  starknet: { tvl: earnTvl(api => starknetStaked(api, earnOnlyOwners.starknet)) },
  aleo: { tvl: earnTvl(api => aleoStaked(api, earnOnlyOwners.aleo)) },
  neo3: { tvl: earnTvl(api => neo3Staked(api, earnOnlyOwners.neo3)) },
  // kava runs a cosmos chain alongside its EVM. sumTokens picks one helper per
  // chain, so config.kava can only carry the 0x owners - the kava1... ones are
  // summed here instead and mergeExports adds the two together.
  kava: { tvl: earnTvl(api => cosmosSumTokens({ api, owners: kavaCosmosOwners, chain: 'kava' })) },
  // same split as kava: config.sei carries the cosmos-side sei1... owners, so the
  // EVM-side native SEI held by the hot wallet is summed here
  sei: { tvl: earnTvl(api => api.sumTokens({ owners: ['0x0d0707963952f2fba59dd06f2b425ace40b492fe', '0xc882b111a75c0c657fc507c04fbfcd2cc984f071'], tokens: [ADDRESSES.null] })) },
  // config.theta counts TFUEL via the EVM rpc; native THETA lives in the account ledger, summed here
  theta: { tvl: earnTvl(api => addThetaBalances(api, config.theta.owners)) },
}

Object.entries(earnStakers).forEach(([chain, owners]) => {
  if (chain === 'sui') return // sui staking uses its own rpc method, set above
  gateEarnTvl[chain] = { tvl: earnTvl(api => cosmosStaked(api, owners)) }
})

Object.entries(earnReceiptTokens).forEach(([chain, args]) => {
  if (chain === 'ethereum') return // merged with the beacon-chain staking above
  gateEarnTvl[chain] = { tvl: earnTvl(api => api.sumTokens(args)) }
})

module.exports = mergeExports([
  cexExports(config),
  gateEarnTvl,
]);
Object.defineProperty(module.exports, '_rawConfig', { value: config, enumerable: false })
