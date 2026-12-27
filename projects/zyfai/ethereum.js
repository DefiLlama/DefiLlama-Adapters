// Aave V3 (Ethereum mainnet) – aToken addresses
const AAVE_POOLS = {
    USDC: '0x98C23E9d8f34FEFb1B7BD6a91B7FF122F4e16F5c', // aEthUSDC
    WETH: '0x4d5F47FA6A74757f35C14fD3a6Ef8E3C9BC514E8', // aEthWETH
    wstETH: '0x0B925eD163218f6662a35e0f0371Ac234f9E9371', // aEthWSTETH
    cbBTC: '0x5c647cE0Ae10658ec44FA4E11A51c96e94efd1Dd', // aEthcbBTC
    WBTC: '0x5Ee5bf7ae06D1Be5997A1A72006FE6C607eC6DE8', // aEthWBTC
    PYUSD: '0x0C0d01AbF3e6aDfcA0989eBbA9d6e85dD58EaB1E', // aEthPYUSD
  };
const COMPOUND_POOLS = {
  USDC: '0xc3d688B66703497DAA19211EEdff47f25384cdc3', // cUSDCv3
  WETH: '0xA17581A9E3356d9A858b789D68B4d866e593aE94', // cWETHv3
  WBTC: '0xe85Dc543813B8c2CFEaAc371517b925a166a9293', // cWBTCv3
  USDT: '0x3Afdc9BCA9213A35503b077a6072F3D0d5AB0840', // cUSDTv3
}
  
  // Spark (Ethereum mainnet)
  const SPARK_POOLS = {
    USDC: '0x28B3a8fb53B741A8Fd78c0fb9A6B2393d896a43d', // spUSDC
    WETH: '0xfE6eb3b609a7C8352A241f7F3A21CEA4e9209B8f', // spETH
  };
  
  // Morpho vaults (Ethereum mainnet)
  const ETHEREUM_MORPHO_POOLS = {
    'Gauntlet USDC Frontier': '0xc582f04d8a82795aa2ff9c8bb4c1c889fe7b754e',
    'Steakhouse USDC': '0xBEEF01735c132Ada46AA9aA4c54623cAA92A64CB',
    'kpk USDC Yield V2': '0xD5cCe260E7a755DDf0Fb9cdF06443d593AaeaA13',
    'Clearstar Yield USDC': '0xFa17f7AAdbfAc2C5d3C8125555404c1AE17Df853',
    'Keyrock USDC': '0x6C26793c7F1e2785c09b460676e797b716f0Bc8E',
    'Smokehouse USDC': '0xBEeFFF209270748ddd194831b3fa287a5386f5bC',
    'Steakhouse High Yield Instant': '0xbeeff2C5bF38f90e3482a8b19F12E5a6D2FCa757',
    'Steakhouse Prime Instant': '0xbeef0046fcab1dE47E41fB75BB3dC4Dfc94108E3',
    'Gauntlet WETH Prime': '0x2371e134e3455e0593363cBF89d3b6cf53740618',
    'Re Ecosystem Vault': '0xD1E9242e075Db4bdd3f3c721D7d5fd4180A94A7e',
    'Gauntlet USDC RWA': '0xA8875aaeBc4f830524e35d57F9772FfAcbdD6C45',
    'Alpha USDC Core': '0xb0f05E4De970A1aaf77f8C2F823953a367504BA9',
    '9Summits USDC': '0x1E2aAaDcF528b9cC08F43d4fd7db488cE89F5741',
    'f(x) Protocol Re7 USDC': '0x4F460bb11cf958606C69A963B4A17f9DaEEea8b6',
    'Avantgarde USDC Conservative': '0xeBBaE8CfAbB0092d5B32f00EBeE0c8139d24dDcd',
    'Coinshift USDC': '0x7204B7Dbf9412567835633B6F00C3Edc3a8D6330',
    'kpk ETH Yield': '0xc88eFFD6e74D55c78290892809955463468E982A',
    'Gauntlet WETH Core': '0x4881Ef0BF6d2365D3dd6499ccd7532bcdBCE0658',
    'Vault Bridge WETH': '0x31A5684983EeE865d943A696AAC155363bA024f9',
    'Steakhouse ETH': '0xBEEf050ecd6a16c4e7bfFbB52Ebba7846C4b8cD4',
    'Hyperithm cbBTC Apex': '0xCdbe4A5B5bAd2BC04492052Df2F881B5727d034d',
    'kpk EURC Yield': '0x0c6aec603d48eBf1cECc7b247a2c3DA08b398DC1',
    'kpk EURC Yield V2': '0xa877D5bb0274dcCbA8556154A30E1Ca4021a275f',
    'Steakhouse Prime EURC': '0xbeef003E31546C7210687f1A7b40d096BE83ec58',
    'Gauntlet EURC Core': '0x2ed10624315b74a78f11FAbedAa1A228c198aEfB',
    'Sky.money USDT savings': '0x23f5E9c35820f4baB695Ac1F19c203cC3f8e1e11',
    'Steakhouse Prime Instant USDT': '0xbeef003C68896c7D2c3c60d363e8d71a49Ab2bf9',
    'Sky.money USDT Risk Capital': '0x2bD3A43863c07B6A01581FADa0E1614ca5DF0E3d',
    'Steakhouse High Yield Instant USDT': '0xbeeff07d991C04CD640DE9F15C08ba59c4FEDEb7',
    'Gauntlet EURC Core V2': '0x842A84Df61DbE701c5dAE345F3f8E64aF727E48C',
    'Wintermute USDC Prime': '0x5dc53a23AdC9f2Bed98de6F59F7F309a7c71FF2B',
    'SwissBorg Morpho USDC': '0x4Ff4186188f8406917293A9e01A1ca16d3cf9E59',
    'KPK USDC Prime Core': '0x1a1985F50352b58090eb36425AfdFacbaC7806F4',
    'Yearn USDC': '0x68Aea7b82Df6CcdF76235D46445Ed83f85F845A3',
    'KPK ETH Yield V2': '0x5dbf760b4fd0cDdDe0366b33aEb338b2A6d77725',
    'KPK USDC Prime': '0x4Ef53d2cAa51C447fdFEEedee8F07FD1962C9ee6',
    'Api3 dCOMP USDC': '0x36cfe1568461E499391ef0A555300F1ae2da2439',
    'Hyperithm USDC Apex': '0x777791C4d6DC2CE140D00D2828a7C93503c67777',
    'Wintermute USDT Select': '0x500aE64100D7DbDb640531085C2F5d40cDC8930D',
    'Gauntlet USDT Frontier': '0xE571B648569619566CF6ce1060C97B621CB635D3',
    'Wintermute USDT Prime': '0xBf29043164660C60A2a72Cd15FFe2304e87B6838',
    'Uniswap USDT': '0xb8274eFADB953FE9ae052D481a3FC5B6A3ceD703',
    'PayPal USD Main': '0xb576765fB15505433aF24FEe2c0325895C559FB2',
    'Sentora Huma PST Main': '0x8381a156958711E230f325428B5eb4b6555C75D9',
    'Sentora mWIN Main': '0x7cBcfc4F64be199eDE6db1D916ddcdb69f666B57',
    'Sentora PRIME Main': '0xC21b08C16458202593D4D9B26b9984Ee67b38BbD',
    'Steakhouse Prime Instant PYUSD': '0xbeef00B5d83C1188F07A5184230a805639c39f04',
    'Keyrock USDC V2': '0x04422053aDDbc9bB2759b248B574e3FCA76Bc145',
    'KPK ETH Prime': '0xBb50A5341368751024ddf33385BA8cf61fE65FF9',
    'Pendle Ecosystem USDC V2': '0x55C1B6e461a6334B567bAF0FEb5D728715446f05',
    'Pendle Ecosystem High Yield USDC': '0xcf609F8327E68b42AF54F9D529b9f65d68038435',
    'KPK USDT Prime': '0x870F0BF29A25A40E7CC087cD5C53e70C11F2C8A8',
    'UltraYield USDT Core': '0x85F3d81a39dF458E45d5EA20f9EB937fAafd282f',
    'Kabu USDC': '0x54210d3f1A066413891AF9E17210E787d5C6e3f4',
    'Huma USDC Main': '0x8aC91877b93330f52b2979a31a4879506021475c',
    '3Jane Ecosystem Vault': '0xe05faDf242331808f504661BEA65972594869826',
  };

  // Fluid (Ethereum mainnet)
  const FLUID_POOLS = {
    USDC: '0x9Fb7b4477576Fe5B32be4C1843aFB1e55F251B33', // fUSDC
    WETH: '0x90551c1795392094FE6D29B758EcCD233cFAa260', // fWETH
    'WETH - Leveraged': '0xA0D3707c569ff8C87FA923d3823eC5D81c98Be78',
    wstETH: '0x2411802D8BEA09be0aF8fD8D08314a63e706b29C',
    USDT: '0x5C20B550819128074FD538Edf79791733ccEdd18',
  };


  // Superform (Ethereum mainnet)
  const SUPERFORM_POOLS = {
    'Flagship WETH SuperVault': '0xa036823b9a24f63c32553367bf181ee04229c3ac', 
    'Flagship USDC SuperVault': '0xf6ebea08a0dfd44825f67fa9963911c81be2a947',
    'Flagship WBTC SuperVault': '0x8c365af7094eaac29314edee577b435892ca93a3'
  };
  
  // Dolomite (Ethereum mainnet)
  const DOLOMITE_POOLS = {
    USDC: '0x444868B6e8079ac2c55eea115250f92C2b2c4D14',
  };
  
  // Euler (Ethereum mainnet)
  const EULER_POOLS = {
    'Euler Earn USDC': '0x3B4802FDb0E5d74aA37d58FD77d63e93d4f9A4AF',
    'Euler Prime WETH': '0xD8b27CF359b7D15710a5BE299AF6e7Bf904984C2',
    'K3 Capital Prime USDC': '0x797DD80692c3b2dAdabCe8e30C07fDE5307D48a9',
    'K3 Capital Earn USDT': '0xb072b2779F1EF1A6A9D2d5fAa1766F341B92aB3a',
    USDC: '0xe0a80d35bB6618CBA260120b279d357978c42BCE', // eUSDC-22
  };
  
  // Wasabi Protocol (Ethereum mainnet)
  const WASABI_POOLS = {
    USDC: '0x7d7bB40f523266B63319Bc3E3f6F351B9E389e8f',
    WETH: '0x630ED8220F9cbc98358a2E2eCb0727D7B9D61397',
  };
  
  // Yearn (Ethereum mainnet) – Morpho Y-WETH Compounder, WETH-2 yVault
  const YEARN_VAULTS = {
    WETH: '0xd9BA99D93ea94a65b5BC838a0106cA3AbC82Ec4F',
    'WETH-2': '0xAc37729B76db6438CE62042AE1270ee574CA7571',
    'USDT-1': '0x310B7Ea7475A0B449Cfd73bE81522F1B88eFAFaa',
  };
  
  // yoProtocol (Ethereum mainnet)
  const YO_PROTOCOL_VAULTS = {
    WETH: '0x3A43AEC53490CB9Fa922847385D82fe25d0E9De7',
  };
  
  // Share is priced on Llama (DETH). The Machine address is not.
  const MAKINA_POOLS = {
    DETH: '0x871aB8E36CaE9AF35c6A3488B049965233DeB7ed',
  };

  // Aave V4 spokes that coins.llama.fi already prices. Counted like every other receipt token.
  const AAVE_V4_POOLS = {
    'Core USDC': '0x531E90a2376902DE8915789Fcc1075e3B0c153E7',
    'Core USDT': '0x5eC44a70F309854fe04d495cFE1B5dA63DD1cc73',
    'Core USDG': '0xAC2435E3C25e8246870D33ce0a26988A46d5DB68',
  };

  const allPoolTokens = [
    ...Object.values(AAVE_POOLS),
    ...Object.values(AAVE_V4_POOLS),
    ...Object.values(MAKINA_POOLS),
    ...Object.values(COMPOUND_POOLS),
    ...Object.values(SPARK_POOLS),
    ...Object.values(ETHEREUM_MORPHO_POOLS),
    ...Object.values(FLUID_POOLS),
    ...Object.values(DOLOMITE_POOLS),
    ...Object.values(EULER_POOLS),
    ...Object.values(WASABI_POOLS),
    ...Object.values(YEARN_VAULTS),
    ...Object.values(YO_PROTOCOL_VAULTS),
    ...Object.values(SUPERFORM_POOLS),
  ];
  
  // ERC-4626 shares coins.llama.fi does not price. Same convertToAssets path as the other unpriced vaults.
  const UNPRICED_VAULTS = [
    '0x7320CF22Ac095bA2a2e0a652F77efB836c2E751b', // Aave V4 Core WETH
    '0x6D9e2Cdd61CaF69af99b275704B6e272C41c6718', // Aave V4 Core EURC
    '0xf72bd5a56de97840f1fdd3641b556126c10aa1c4', // Concrete WBTC
  ];

  // Morpho Blue market id. Not an ERC-20, so it stays out of allPoolTokens.
  const MORPHO_BLUE_MARKETS = [
    '0x6d95bf5fad1b0427205ee2b595f80b52e22394173de0832efa79fde88abb8525', // USDC/MORPHO
  ];

  module.exports = {
    allPoolTokens,
    unpricedVaults: UNPRICED_VAULTS,
    morphoBlueMarkets: MORPHO_BLUE_MARKETS,
  };
  
  