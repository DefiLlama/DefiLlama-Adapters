const ADDRESSES = require('../../projects/helper/coreAssets.json')
// Bulk-migrated static sumTokens adapters (behavior-verified equivalent to their
// former projects/ source files). Same config shape as data1.js / data2.js.
module.exports = {
  "edgeX": {
    "ethereum": {
      "tvl": { "owners": ["0xc0a1a1e4af873e9a37a0cac37f3ab81152432cc5","0xfAaE2946e846133af314d1Df13684c89fA7d83DD","0x7F861a7db997B4f6E5Ef9954A3b5D5b29c463Cb2","0x61A7EBc69A34e72005a195B42b5d5577C20032aD","0xc64e528c6439a204da1b519e78aa43f9e4b32f00"], "tokens": [ADDRESSES.ethereum.USDT,"0x23878914efe38d27c4d67ab83ed1b93a74d4086a",ADDRESSES.ethereum.USDC,ADDRESSES.null] },
    },
    "arbitrum": {
      "tvl": { "owners": ["0xceeed84620e5eb9ab1d6dfc316867d2cda332e41","0x6F4836aFD5e21EDcee9b838C5a4125829EC198d0","0x107695630130919cb040B095b9b20511D6e211bB","0x81144d6E7084928830f9694a201E8c1ce6eD0cb2","0xc64e528c6439a204da1b519e78aa43f9e4b32f00"], "tokens": [ADDRESSES.arbitrum.USDT,ADDRESSES.arbitrum.USDC_CIRCLE,ADDRESSES.null] },
    },
    "bsc": {
      "tvl": { "owners": ["0x3EedB0d9C95263778a62081F2A62FC77a392116d"], "tokens": [ADDRESSES.bsc.USDT] },
    },
    "arc": {
      "tvl": { "owners": ["0xc64e528c6439a204da1b519e78aa43f9e4b32f00"], "tokens": [ADDRESSES.arc.USDC] },
    },
    "edgex": {
      "tvl": { "owners": ["0xc8B4cF96bBC915f11C4f8B6F7654eF46C7af3783"], "tokens": [ADDRESSES.edgex.USDC] },
    },
  },
  "gblin": {
    "methodology": "TVL is the WETH, cbBTC and USDC held by the GBLIN vault on Base, plus the balance still held by the previous index contract until its holders migrate.",
    "base": {
      "tvl": { "owners": ["0xc2181d975c05c8c724b334bcED0764c0b86B1D53", "0x36C81d7E1966310F305eA637e761Cf77F90852f0"], "tokens": [ADDRESSES.optimism.WETH_1,ADDRESSES.ethereum.cbBTC,ADDRESSES.base.USDC] },
    },
  },
  "risq": {
    "bsc": {
      "tvl": { "tokensAndOwners": [[ADDRESSES.null,"0x55D10490C500FBF334C0fD91A0b205a5D64b9367"]] },
    },
  },
  "pred": {
    "methodology": "USDC held in ConditionalTokens contracts and NegRisk WrappedCollateral contracts (latest and legacy deployments).",
    "base": {
      "tvl": { "owners": ["0x03C6c6fbdc0c719Dc878fCe24deBaBC31B2B4a27", "0x76c175e7ad7f794e2478345ee50d8290088a797d","0x4e9608d5cf77f22b2d5543b6c65a8c5417e8122c","0xc7e015b63d8226444a028c57fcaa1d30bfc3178c","0xa291d33e4670ab6bcd2c631231396ef12e138380","0xc83c5cca746d213d9cf63fe668e7eb8dee35314b","0xb365835f194e383354367572d0eb9d2dce46b693"], "tokens": [ADDRESSES.base.USDC] },
    },
  },
  "ethos-network": {
    "methodology": "TVL is the ETH held in the v1 Vouch contract. Staking is the WHUF held in the EthosVouchV2 contract. Each vouch represents a trust relationship backed by ETH or WHUF.",
    "start": "2025-01-21",
    "base": {
      "tvl": { "owner": "0xD89E6B7687f862dd6D24B3B2D4D0dec6A89A6fdd", "tokens": [ADDRESSES.null] },
      "staking": { "owners": ["0x8B5Ef9c00152CaDBfedA4f59212EDB6e2e45de11"], "tokens": ["0xeeee77bC7e82c0d4166d52F58239D4c5Bf41eeee"] },
    },
  },
  "ethos-markets": {
    "methodology": "TVL is the ETH held in the v1 Reputation Markets contract. Staking is the WHUF held in the EthosMarket contract. Markets allow trading trust/distrust votes against Ethos network profiles on an AMM.",
    "start": "2025-01-21",
    "base": {
      "tvl": { "owner": "0xC26F339F4E46C776853b1c190eC17173DBe059Bf", "tokens": [ADDRESSES.null] },
      "staking": { "owners": ["0x27F49210bc000BEE3197aFB4397969df35810919"], "tokens": ["0xeeee77bC7e82c0d4166d52F58239D4c5Bf41eeee"] },
    },
  },
  "king-finance": {
    "bsc": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0x66e5388c84da5a30ebe58eeac73bbceb59c9f1ae"], "tokens": ["0x74f08aF7528Ffb751e3A435ddD779b5C4565e684"] },
    },
  },
  "blasterswap-vaults": {
    "blast": {
      "tvl": { "owners": ["0x0464a36beCf9967111D2dCAb57CAf4a2376f6E3F"], "tokens": [ADDRESSES.blast.BLAST] },
      "staking": { "owners": ["0xC52fb7E613e401a0195C2fdB369618580D58C91D","0x013249266842e078999088807033D80531A84260"], "tokens": ["0xd43D8aDAC6A4C7d9Aeece7c3151FcA8f23752cf8","0x5ffd9EbD27f2fcAB044c0f0a26A45Cb62fa29c06"] },
    },
  },
  "stakin-gg": {
    "methodology": "Counts WETH in the project’s main contract",
    "start": 28896428,
    "base": {
      "tvl": { "owners": ["0xEF5E916de82839A8131eaac866280492966cd37C"], "tokens": [ADDRESSES.optimism.WETH_1] },
    },
  },
  "nomad": {
    "methodology": "counts the total amount of assets locked in the Nomad token bridge.",
    "ethereum": {
      "tvl": { "tokensAndOwners": [[ADDRESSES.ethereum.FRAX,"0x88A69B4E698A4B090DF6CF5Bd7B2D47325Ad30A3"],[ADDRESSES.ethereum.USDC,"0x88A69B4E698A4B090DF6CF5Bd7B2D47325Ad30A3"],[ADDRESSES.ethereum.DAI,"0x88A69B4E698A4B090DF6CF5Bd7B2D47325Ad30A3"],[ADDRESSES.ethereum.USDT,"0x88A69B4E698A4B090DF6CF5Bd7B2D47325Ad30A3"],[ADDRESSES.ethereum.FXS,"0x88A69B4E698A4B090DF6CF5Bd7B2D47325Ad30A3"],[ADDRESSES.ethereum.WETH,"0x88A69B4E698A4B090DF6CF5Bd7B2D47325Ad30A3"],[ADDRESSES.ethereum.WBTC,"0x88A69B4E698A4B090DF6CF5Bd7B2D47325Ad30A3"],["0x40EB746DEE876aC1E78697b7Ca85142D178A1Fc8","0x88A69B4E698A4B090DF6CF5Bd7B2D47325Ad30A3"],["0xD417144312DbF50465b1C641d016962017Ef6240","0x88A69B4E698A4B090DF6CF5Bd7B2D47325Ad30A3"],["0xf1a91C7d44768070F711c68f33A7CA25c8D30268","0x88A69B4E698A4B090DF6CF5Bd7B2D47325Ad30A3"],["0x3431F91b3a388115F00C5Ba9FdB899851D005Fb5","0x88A69B4E698A4B090DF6CF5Bd7B2D47325Ad30A3"],["0x3d6F0DEa3AC3C607B3998e6Ce14b6350721752d9","0x88A69B4E698A4B090DF6CF5Bd7B2D47325Ad30A3"],["0xEB4C2781e4ebA804CE9a9803C67d0893436bB27D","0x88A69B4E698A4B090DF6CF5Bd7B2D47325Ad30A3"],["0xfE18be6b3Bd88A2D2A7f928d00292E7a9963CfC6","0x88A69B4E698A4B090DF6CF5Bd7B2D47325Ad30A3"],["0x0316EB71485b0Ab14103307bf65a021042c6d380","0x88A69B4E698A4B090DF6CF5Bd7B2D47325Ad30A3"]] },
    },
    "moonbeam": {
      "tvl": { "tokensAndOwners": [] },
    },
    "milkomeda": {
      "tvl": { "tokensAndOwners": [] },
    },
    "evmos": {
      "tvl": { "tokensAndOwners": [] },
    },
  },
  "ivx": {
    "berachain": {
      "tvl": { "owners": ["0x598eE20d8D372665a96AFba9d3B0Bfd817f1f340"], "tokens": [ADDRESSES.berachain.HONEY,ADDRESSES.fuse.WETH_3,ADDRESSES.berachain.WBERA,ADDRESSES.bsc.WBTC] },
    },
  },
  "component": {
    "ethereum": {
      "tvl": {  },
      "staking": { "owners": ["0x79876b5062160C107e02826371dD33c047CCF2de"], "tokens": ["0x9f20Ed5f919DC1C1695042542C13aDCFc100dcab"] },
    },
    "xdai": {
      "tvl": {  },
    },
    "bsc": {
      "tvl": {  },
    },
  },
  "truefeedback": {
    "celo": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0x588069878442856b683ab39f410ed96b72fb542a"], "tokens": ["0xbDd31EFfb9E9f7509fEaAc5B4091b31645A47e4b"] },
    },
    "kava": {
      "staking": { "owners": ["0x067543c3D97753dDA22A2cF6a806f47BD6A17B6A"], "tokens": ["0xbd10f04b8b5027761fcaad42421ad5d0787211ee"] },
    },
  },
  "ryoshi-royale": {
    "methodology": "TVL counts native CRO held in the Battle Rewards contract. Staking counts RYOSHI held in the Vaults contract.",
    "cronos": {
      "tvl": { "owner": "0x15b7d7402441DEA17637D5Edb373Ea773f135EDe", "tokens": [ADDRESSES.null] },
      "staking": { "owner": "0x200246E9c5E80496EaD817632d543B869A4537cC", "tokens": ["0x055c517654d72A45B0d64Dc8733f8A38E27Fd49C"] },
    },
  },
  "pegasusfinance": {
    "methodology": "WETH supplied to liquidity pool + leftover weth in treasury",
    "optimism": {
      "tvl": { "owners": ["0x7398c321449d836cec83582a678ccb8650360a18"], "tokens": [ADDRESSES.optimism.WETH_1] },
    },
  },
  "keel-finance": {
    "methodology": "TVL is calculated by summing token balances in Keel Finance's AllocatorVault, AllocatorBuffer, and ALM Proxy contracts on Ethereum.",
    "ethereum": {
      "tvl": { "owners": ["0xe4470DD3158F7A905cDeA07260551F72d4bB0e77","0x065E5De3D3A08c9d14BF79Ce5A6d3D0E8794640c","0xa5139956eC99aE2e51eA39d0b57C42B6D8db0758"], "tokens": [ADDRESSES.ethereum.USDC,ADDRESSES.ethereum.USDT,ADDRESSES.ethereum.DAI,ADDRESSES.ethereum.USDS,ADDRESSES.ethereum.SDAI,ADDRESSES.ethereum.sUSDS,ADDRESSES.ethereum.sUSDe,"0xBc65ad17c5C0a2A4D159fa5a503f4992c7B545FE",ADDRESSES.ethereum.WETH,ADDRESSES.ethereum.WSTETH,ADDRESSES.ethereum.RETH,ADDRESSES.ethereum.WBTC,ADDRESSES.ethereum.tBTC] },
    },
  },
  "premio": {
    "methodology": "TVL counts staked PREMIO coins on the platform itself. CoinGecko is used to find the price of tokens in USD.",
    "celo": {
      "staking": { "owners": ["0x1DA2C9f15E2399960032dCF709B873712626ABF1"], "tokens": ["0x94140c2ea9d208d8476ca4e3045254169791c59e"] },
    },
    "kava": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0x0281CBD3e40Ce01b514360a47BdB4dB26Dd76bc3"], "tokens": ["0x9B82ee2C5e811d9849D7766edC3D750d9ab6492c"] },
    },
  },
  "prisma-dex": {
    "methodology": "Counts Native USDC and ETH locked across the verified PRISMA DEX smart contracts on Arbitrum One (PrismaLLPVault, PrismaZKLedger, and PrismaP2PEscrow).",
    "arbitrum": {
      "tvl": { 
        "owners": [ 
          '0x78e164fd1cA32f766f2AC7d1519513791Ecd84bf', // PrismaLLPVault (PLP)
          '0x62e663DE94998c979a8De5CC002cDE24DE1e209E', // PrismaZKLedger
          '0xC5a12dE8DdcB86D2E99c2747c7d65b34Dd9eB22C', // PrismaP2PEscrow]}
        ],
        "tokens": [ADDRESSES.arbitrum.USDC_CIRCLE, ADDRESSES.null]
      }
    }
  },
  "astriddao": {
    "methodology": "Total locked collateral assets (in ERC-20 form) in ActivePool and DefaultPool",
    "astar": {
      "tvl": { "tokensAndOwners": [["0x19574c3c8fafc875051b665ec131b7e60773d2c9","0x70724b57618548eE97623146F76206033E67086e"],["0x19574c3c8fafc875051b665ec131b7e60773d2c9","0x2fE3FDf91786f75C92e8AB3B861588D3D051D83F"],[ADDRESSES.oasis.ceUSDT,"0x892af684Afd5fCee1023f7811C35fd695Bf0cd6f"],[ADDRESSES.oasis.ceUSDT,"0xe487b9066A8fFde840b29892f1052CBEdccc3073"],["0x6de33698e9e9b787e09d3bd7771ef63557e148bb","0xCE90059FbCEc696634981945600d642A79e262aD"],["0x6de33698e9e9b787e09d3bd7771ef63557e148bb","0x3aD8FE12674B4c9481d5C7585ed5bDC4E35025b9"],["0xffffffffffffffffffffffffffffffffffffffff","0x8cd0b101838b082133e25eEb76C916Ae2AC56f36"],["0xffffffffffffffffffffffffffffffffffffffff","0x4e8B4867899A69bB05EFa6A16e68363C2BBeB02f"],[ADDRESSES.moonbeam.USDC,"0x5070d543654D866964C44E610a3b7f85fcAf2859"],[ADDRESSES.moonbeam.USDC,"0xEb80f1a9ede36412cF26E1e35ae74dbA30cCfF02"],[ADDRESSES.moonbeam.USDT,"0x5Ec419F08602caE5e4C591dE65bD640d66673035"],[ADDRESSES.moonbeam.USDT,"0x2eE0F3daa042af6Fdd56f0194d5aBfdA0A723D95"],["0xad543f18cff85c77e140e3e5e3c3392f6ba9d5ca","0x1685E4f68FD9A50246ce92F0eb07a977591F5Ba2"],["0xad543f18cff85c77e140e3e5e3c3392f6ba9d5ca","0xD69eB04d9ff456A31Da6D2a20538512C433ac1Ca"],["0x3795c36e7d12a8c252a20c5a7b455f7c57b60283","0x74dFF63491B39E5fFE0Be44Ee3B23F674C27DB7c"],["0x3795c36e7d12a8c252a20c5a7b455f7c57b60283","0x8EE2f5403246b86d7493ddCeED19f9347bc4DF1D"]] },
    },
  },
  "luchadores": {
    "methodology": "- Staking : Players can stake their $LUCHA to earn $MASK and access in-game services or equipment.\r\n    - Treasury : 100% of the funds collected during the first raffle (purchase of wearable) have been kept in treasury to build a long term economic strategy. Luchadores.io own 60% of LP token to improve liquidity and facilitate user swaps.\r\n    - Reward Pool : 90% of the revenues generated in the game are redistributed to the players in this wallet (the 10% is shared between treasury and dev)\r",
    "polygon": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0xC5E9E8574c27747B4D537ef94e2448a3A0525dF4","0x72104d619BaEDf632936d9dcE38C089CA3bf12Dc"], "tokens": ["0x6749441Fdc8650b5b5a854ed255C82EF361f1596"] },
      "pool2": { "owners": ["0x1F0ee42D005b89814a01f050416b28c3142ac900"], "tokens": ["0x924EC7ed38080E40396c46F6206A6d77D0B9f72d"] },
    },
  },
  "miner": {
    "misrepresentedTokens": true,
    "ethereum": {
      "tvl": { "owners": ["0x39cae2CE1bFC446d22b423D08CfC50F04DFD10b6","0xDc0fE7b8579995ABf20b1FCb61Fd57986844b6Ac"], "tokens": ["0x68BbEd6A47194EFf1CF514B50Ea91895597fc91E","0xDc0fE7b8579995ABf20b1FCb61Fd57986844b6Ac"] },
      "staking": { "owners": ["0x335D87736b4693E5ED3e5C4f6C737A5a87aFA029"], "tokens": ["0x23CbB9F0de3258DE03baaD2BCeA4FCCC55233af0"] },
    },
    "base": {
      "tvl": { "owners": ["0x335D87736b4693E5ED3e5C4f6C737A5a87aFA029"], "tokens": ["0x18A8BD1fe17A1BB9FFB39eCD83E9489cfD17a022"] },
    },
  },
  "unibtc": {
    "ethereum": {
      "tvl": { "owner": "0x047D41F2544B7F63A8e991aF2068a363d210d6Da", "tokens": [ADDRESSES.ethereum.WBTC,ADDRESSES.mantle.FBTC,"0xd681C5574b7F4E387B608ed9AF5F5Fc88662b37c"] },
    },
    "arbitrum": {
      "tvl": { "owner": "0x84E5C854A7fF9F49c888d69DECa578D406C26800", "tokens": [ADDRESSES.arbitrum.WBTC] },
    },
    "mode": {
      "tvl": { "owner": "0x84E5C854A7fF9F49c888d69DECa578D406C26800", "tokens": [ADDRESSES.mode.WBTC] },
    },
    "optimism": {
      "tvl": { "owner": "0xF9775085d726E782E83585033B58606f7731AB18", "tokens": [ADDRESSES.optimism.WBTC] },
    },
    "mantle": {
      "tvl": { "owner": "0xF9775085d726E782E83585033B58606f7731AB18", "tokens": [ADDRESSES.mantle.FBTC,"0xd681C5574b7F4E387B608ed9AF5F5Fc88662b37c"] },
    },
    "bob": {
      "tvl": { "owner": "0x2ac98DB41Cbd3172CB7B8FD8A8Ab3b91cFe45dCf", "tokens": [ADDRESSES.bob.WBTC] },
    },
    "zeta": {
      "tvl": { "owner": "0x84E5C854A7fF9F49c888d69DECa578D406C26800", "tokens": [ADDRESSES.zeta.BTC] },
    },
    "bsc": {
      "tvl": { "owner": "0x84E5C854A7fF9F49c888d69DECa578D406C26800", "tokens": [ADDRESSES.mantle.FBTC,ADDRESSES.bsc.BTCB] },
    },
    "bsquared": {
      "tvl": { "owner": "0xF9775085d726E782E83585033B58606f7731AB18", "tokens": [ADDRESSES.null,ADDRESSES.optimism.WETH_1] },
    },
    "merlin": {
      "tvl": { "owner": "0xF9775085d726E782E83585033B58606f7731AB18", "tokens": [ADDRESSES.null,ADDRESSES.merlin.WBTC,ADDRESSES.merlin.WBTC_1] },
    },
    "btr": {
      "tvl": { "owner": "0xF9775085d726E782E83585033B58606f7731AB18", "tokens": [ADDRESSES.null,ADDRESSES.btr.WBTC] },
    },
  },
  "alienx": {
    "ethereum": {
      "tvl": { "owners": ["0x69aB55146Bc52A0b31F74dBDc527b8B7e9c7C27c","0x5625d2a46fc582b3e6dE5288D9C5690B20EBdb8D"], "tokens": ["0xB50721BCf8d664c30412Cfbc6cf7a15145234ad1",ADDRESSES.ethereum.USDC,ADDRESSES.ethereum.USDT] },
    },
  },
  "aquabank": {
    "methodology": "TVL is calculated from the yield-bearing protocol token balances held by AquaBank minting contracts, representing the stablecoins backing bUSDT, bUSDC, and bAUSD across Benqi, Euler, and Aave V3.",
    "avax": {
      "tvl": { "owners": ["0x7D336B49879a173626E51BFF780686D88b8081ec","0xb06DE2E9a339d201661045b7D845De3d20373b4F","0xcCB7De5b7788de551E3b85b50e4834D5B7e3F27c","0x61E8f77eD693d3edeCBCc2dd9c55c1d987c47775","0xa62BF981Ad60bF389f6935585b7861a8EF4D404f","0x01C72156E8265182A728c51A30Caa70F263E4D66","0x1958a8026389F35EaBDeBd9093D960eda15d36B0"], "tokens": ["0xd8fcDa6ec4Bdc547C0827B8804e89aCd817d56EF","0xa446938b0204Aa4055cdFEd68Ddf0E0d1BAB3E9E","0xB715808a78F6041E46d61Cb123C9B4A27056AE9C","0x190D94613A09ad7931FcD17CD6A8F9B6B47ad414","0x625E7708f30cA75bfd92586e17077590C60eb4cD","0x724dc807b04555b71ed48a6896b6F41593b8C637","0x6ab707Aca953eDAeFBc4fD23bA73294241490620"] },
    },
  },
  "unit": {
    "ethereum": {
      "tvl": { "owner": "0xb1cff81b9305166ff1efc49a129ad2afcd7bcf19", "tokens": ["0x92e187a03b6cd19cb6af293ba17f2745fd2357d5","0x1ceb5cb57c4d4e2b2433641b95dd330a33185a44","0x2ba592F78dB6436527729929AAf6c908497cB200",ADDRESSES.ethereum.WETH,"0x0Ae055097C6d159879521C384F1D2123D1f195e6",ADDRESSES.ethereum.USDC,"0xbC396689893D065F41bc2C6EcbeE5e0085233447",ADDRESSES.ethereum.AAVE,ADDRESSES.ethereum.FTM,ADDRESSES.ethereum.YFI,ADDRESSES.ethereum.CRV,ADDRESSES.ethereum.SUSHI,"0x4688a8b1f292fdab17e9a90c8bc379dc1dbd8713","0x8798249c2E607446EfB7Ad49eC89dD1865Ff4272","0xb753428af26e81097e7fd17f40c88aaa3e04902c","0xc944e90c64b2c07662a292be6244bdf05cda44a7","0x3472A5A71965499acd81997a54BBA8D852C6E53d","0xc5bddf9843308380375a611c18b50fb9341f502a","0x1337def16f9b486faed0293eb623dc8395dfe46a",ADDRESSES.ethereum.WBTC,"0xeb4c2781e4eba804ce9a9803c67d0893436bb27d","0xd291e7a03283640fdc51b121ac401383a46cc623",ADDRESSES.ethereum.DAI] },
    },
  },
  "perp": {
    "ethereum": {
      "staking": { "owners": ["0x0f346e19F01471C02485DF1758cfd3d624E399B4"], "tokens": ["0xbC396689893D065F41bc2C6EcbeE5e0085233447"] },
    },
    "optimism": {
      "tvl": { "owners": ["0xAD7b4C162707E0B2b5f6fdDbD3f8538A5fbA0d60"], "tokens": [ADDRESSES.optimism.USDC,ADDRESSES.optimism.USDT,ADDRESSES.optimism.OP,ADDRESSES.optimism.WETH_1,ADDRESSES.optimism.FRAX] },
      "staking": { "owners": ["0xD360B73b19Fb20aC874633553Fb1007e9FcB2b78"], "tokens": ["0x9e1028F5F1D5eDE59748FFceE5532509976840E0"] },
    },
  },
  "bitmap-game": {
    "merlin": {
      "tvl": { "owners": ["0x8567bD39b8870990a2cA14Df3102a00A7d72f7E3","0xb311c4b8091aff30Bb928b17Cc59Ce5D8775b13A"], "tokens": ["0x5c46bFF4B38dc1EAE09C5BAc65872a1D8bc87378"] },
      "staking": { "owners": ["0x8567bD39b8870990a2cA14Df3102a00A7d72f7E3","0xb311c4b8091aff30Bb928b17Cc59Ce5D8775b13A"], "tokens": ["0x7b0400231Cddf8a7ACa78D8c0483890cd0c6fFD6"] },
    },
  },
  "nestfi": {
    "methodology": "TVL counts NEST tokens used as collateral by the protocol.",
    "bsc": {
      "tvl": { "owners": ["0x65e7506244CDdeFc56cD43dC711470F8B0C43beE"], "tokens": ["0x98f8669F6481EbB341B522fCD3663f79A3d1A6A7"] },
    },
    "ethereum": {
      "tvl": { "owners": ["0x12858F7f24AA830EeAdab2437480277E92B0723a"], "tokens": ["0x04abEdA201850aC0124161F037Efd70c74ddC74C"] },
    },
  },
  "impact-market": {
    "celo": {
      "tvl": { "__empty": true },
      "staking": { "tokensAndOwners": [["0x46c9757C5497c5B1f2eb73aE79b6B67D119B0B58","0x8f8BB984e652Cb8D0aa7C9D6712Ec2020EB1BAb4"]] },
    },
  },
  "memeta": {
    "manta": {
      "tvl": { "owner": "0xD76A1A03C4873042c50ba77cE455C793C70d1b2d", "tokens": [ADDRESSES.manta.WETH,ADDRESSES.manta.USDC,ADDRESSES.manta.USDT,ADDRESSES.manta.WBTC] },
    },
  },
  "dotflat": {
    "methodology": "TVL counts ETH collateral locked in CDP positions.",
    "start": "2025-01-21",
    "ethereum": {
      "tvl": { "owners": ["0xbCf58DE37791eFe60fE87a6d420FE8F7AEA99ef8"], "tokens": [ADDRESSES.null] },
    },
  },
  "openLedger": {
    "ethereum": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0xC4B6A514449375eD2208E050540dBDf0dCAdA619","0xaDB85bDF08E492E9B62B0d0F705113d1E379ED85"], "tokens": ["0xA227Cc36938f0c9E09CE0e64dfab226cad739447"] },
    },
    "bsc": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0xaDB85bDF08E492E9B62B0d0F705113d1E379ED85"], "tokens": ["0xA227Cc36938f0c9E09CE0e64dfab226cad739447"] },
    },
    "open": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0xF8Cc9204543Bc0CBf289c7af5AD7E28441529150"], "tokens": [ADDRESSES.null] },
    },
  },
  "blastup": {
    "hallmarks": [["2024-06-05","IDO Farming Launch"]],
    "blast": {
      "tvl": { "owners": ["0x0E84461a00C661A18e00Cab8888d146FDe10Da8D"], "tokens": [ADDRESSES.blast.USDB,ADDRESSES.blast.WETH] },
      "staking": { "owners": ["0x115ebda9489cf250ff0e8ea9f473c96c222a874c","0x2e36e05e7ecd36164ada93752a9a82c1efaa9582","0xf399110e921d25dd1ad6a0eef020991df3dd0cd3","0xb0d7902685a4f4d916a21a0ed721298d590cd9cd","0x520bf8e72f9e808102eb421fb03764624d1984e9","0xc3524c6fdce9e60c1a1ddce54953973264097542"], "tokens": ["0x59c159e5a4f4d1c86f7abdc94b7907b7473477f6","0xf8a5d147a3a3416ab151758d969eff15c27ab743"] },
    },
  },
  "zkdx": {
    "methodology": "zkDX counts the staking values as tvl",
    "era": {
      "tvl": { "owners": ["0x79033C597B7d8e752a7511cF24512f4A7217C0B8","0xd6cce119B45Efcb378a4735a96aE08826A37ca1c","0xDC9e925D2BB683d47203eCEddBD1d733EC035CaE","0xA9C595C8F718898f7eb96964Bc92517365c901C9"], "tokens": [ADDRESSES.era.WETH,ADDRESSES.era.USDC] },
    },
    "linea": {
      "tvl": { "owners": ["0x3e636c4dC9Bd55831055c3400160e1e8A25DaD8a","0xE0D1977a23cb90252B9997aB07b03136E214E0C6","0x3a85b87e81cD99D4A6670f95A4F0dEdAaC207Da0"], "tokens": [ADDRESSES.linea.WETH,ADDRESSES.linea.USDC] },
    },
    "zklink": {
      "tvl": { "owners": ["0xb5e635f2cB9eAC385D679069f8e0d1740436b355","0xa6DbD1bdB1DC4339Df51d90Ce306CCE6edFbbbb1"], "tokens": [ADDRESSES.null,ADDRESSES.zklink.USDC] },
    },
  },
  "g7": {
    "arbitrum": {
      "tvl": { "owners": ["0x404922a9B29b4a5205a6074AbA31A7392BD28944"], "tokens": [ADDRESSES.arbitrum.USDC_CIRCLE] },
    },
  },
  "felix-usdhl": {
    "ethereum": {
      "tvl": { "owners": ["0x36f586A30502AE3afb555b8aA4dCc05d233c2ecE"], "tokens": ["0x866a2bf4e572cbcf37d5071a7a58503bfb36be1b"] },
    },
    "hyperliquid": {
      "tvl": { "owners": ["0xb50a96253abdf803d85efcdce07ad8becbc52bd5"], "tokens": ["0x866a2bf4e572cbcf37d5071a7a58503bfb36be1b"] },
    },
  },
  "aark": {
    "arbitrum": {
      "tvl": { "owner": "0x7A5df878e195D09F1C0bbba702Cfdf0ac9d0a835", "tokens": [ADDRESSES.arbitrum.WETH,ADDRESSES.arbitrum.USDC,ADDRESSES.arbitrum.FRAX,ADDRESSES.arbitrum.USDC_CIRCLE,ADDRESSES.arbitrum.WSTETH,ADDRESSES.optimism.DAI,ADDRESSES.arbitrum.ARB,ADDRESSES.arbitrum.USDT,"0x9C2433dFD71096C435Be9465220BB2B189375eA7","0x6853EA96FF216fAb11D2d930CE3C508556A4bdc4","0x47c031236e19d024b42f8AE6780E44A573170703","0xC25cEf6061Cf5dE5eb761b50E4743c1F5D7E5407","0xD9535bB5f58A1a75032416F2dFe7880C30575a41","0xB686BcB112660343E6d15BDb65297e110C8311c4","0xec70dcb4a1efa46b8f2d97c310c9c4790ba5ffa8",ADDRESSES.arbitrum.WBTC,"0x9bEcd6b4Fb076348A455518aea23d3799361FE95"] },
    },
  },
  "sharwa-finance": {
    "start": 385225783,
    "methodology": "Sums tokens supplied to liquidity pools and assets stored in margin accounts.",
    "arbitrum": {
      "tvl": { "tokensAndOwners": [[ADDRESSES.arbitrum.WETH,"0xc2c105e981F46a011D19511F8a118991663B136b"],[ADDRESSES.arbitrum.WBTC,"0x20D96638DA7B7e8FD7B78427EA49048d4A847946"],[ADDRESSES.arbitrum.USDC_CIRCLE,"0x02434cD23972C82FbAbf610D157b41bFB45A45a3"],[ADDRESSES.arbitrum.USDC,"0x5c479762C8Fe57B6D874893a4B4932B40F612580"],[ADDRESSES.arbitrum.USDC_CIRCLE,"0x5c479762C8Fe57B6D874893a4B4932B40F612580"],[ADDRESSES.arbitrum.WETH,"0x5c479762C8Fe57B6D874893a4B4932B40F612580"],[ADDRESSES.arbitrum.WBTC,"0x5c479762C8Fe57B6D874893a4B4932B40F612580"],[ADDRESSES.arbitrum.USDC_CIRCLE,"0xA4113Ac6Cc41141B819f34d81F6ccdabcA07AecF"],[ADDRESSES.arbitrum.WETH,"0x2839851d52e4dce3c714D199716b5f0fc9dbbaAa"],[ADDRESSES.arbitrum.WBTC,"0x6302e6683422cAFdC48fBA98309b559AABa95386"],[ADDRESSES.arbitrum.USDC_CIRCLE,"0x069cdfF47380bFcFa40D84f70834779DAaE96726"],[ADDRESSES.arbitrum.USDC,"0x069cdfF47380bFcFa40D84f70834779DAaE96726"],[ADDRESSES.arbitrum.WETH,"0x069cdfF47380bFcFa40D84f70834779DAaE96726"],[ADDRESSES.arbitrum.WBTC,"0x069cdfF47380bFcFa40D84f70834779DAaE96726"]] },
    },
  },
  "paragons-dao": {
    "methodology": "TVL of ParagonsDAO corresponds to the staking of PDT tokens in the staking contract.",
    "start": 18751707,
    "base": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0x51e025cb3ee0b99a84f7fb80994198281e29aa3e"], "tokens": ["0xeff2A458E464b07088bDB441C21A42AB4b61e07E"] },
    },
  },
  "cardstarter": {
    "ethereum": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0xad2fd18932c39fa5085429853e1f0d39a65a438e"], "tokens": ["0x3d6f0dea3ac3c607b3998e6ce14b6350721752d9"] },
      "pool2": { "owners": ["0x7Dca3372A0a236A305FdEC3D48d52B09dff82E14"], "tokens": ["0x94ae6d2390680ac6e6ee6069be42067d6ad72e2a","0x984A3eAB3Cf2Fc2b4ca6E4A3768624a8272fe2a3","0x5b6be21c4d1f2c1c5A3d6Af3599f3BB0a785AE2F"] },
    },
  },
  "oceanpoint": {
    "ethereum": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0x13299657e662894b933Bb3Ee73F7f8dA94b55451","0x1802f66868d0649687a7a6bc9b8a4292e148daec","0x6f1e92fb8a685aaa0710bad194d7b1aa839f7f8a","0x57ba886442d248C2E7a3a5826F2b183A22eCc73e"], "tokens": ["0x509A38b7a1cC0dcd83Aa9d06214663D9eC7c7F4a"] },
      "pool2": { "owners": ["0x13299657e662894b933Bb3Ee73F7f8dA94b55451","0x1802f66868d0649687a7a6bc9b8a4292e148daec","0x6f1e92fb8a685aaa0710bad194d7b1aa839f7f8a","0x57ba886442d248C2E7a3a5826F2b183A22eCc73e"], "tokens": ["0x0E85fB1be698E777F2185350b4A52E5eE8DF51A6"] },
    },
  },
  "shimmerbridge": {
    "methodology": "Tokens bridged via shimmerbridge.org are counted as TVL",
    "misrepresentedTokens": true,
    "hallmarks": [["2023-12-27","First Launch"]],
    "ethereum": {
      "tvl": { "tokensAndOwners": [[ADDRESSES.ethereum.USDC,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"],[ADDRESSES.ethereum.USDT,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"],[ADDRESSES.ethereum.WBTC,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"],[ADDRESSES.ethereum.WETH,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"]] },
    },
    "bsc": {
      "tvl": { "tokensAndOwners": [[ADDRESSES.bsc.USDC,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"],[ADDRESSES.bsc.USDT,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"],[ADDRESSES.bsc.WBNB,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"]] },
    },
    "arbitrum": {
      "tvl": { "tokensAndOwners": [[ADDRESSES.arbitrum.USDC_CIRCLE,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"],[ADDRESSES.arbitrum.USDT,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"],[ADDRESSES.arbitrum.WBTC,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"],[ADDRESSES.arbitrum.WETH,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"]] },
    },
    "polygon": {
      "tvl": { "tokensAndOwners": [[ADDRESSES.polygon.USDC_CIRCLE,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"],[ADDRESSES.polygon.USDT,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"],[ADDRESSES.polygon.WBTC,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"],[ADDRESSES.polygon.WETH_1,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"],[ADDRESSES.polygon.WMATIC_2,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"]] },
    },
    "base": {
      "tvl": { "tokensAndOwners": [[ADDRESSES.base.USDC,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"],[ADDRESSES.optimism.WETH_1,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"]] },
    },
    "avax": {
      "tvl": { "tokensAndOwners": [[ADDRESSES.avax.USDC,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"],[ADDRESSES.avax.USDt,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"],[ADDRESSES.avax.WAVAX,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"]] },
    },
    "optimism": {
      "tvl": { "tokensAndOwners": [[ADDRESSES.optimism.USDC_CIRCLE,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"],[ADDRESSES.optimism.USDT,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"],[ADDRESSES.optimism.WBTC,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"],[ADDRESSES.optimism.WETH_1,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"]] },
    },
    "fantom": {
      "tvl": { "tokensAndOwners": [[ADDRESSES.fantom.USDC_L0,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"],[ADDRESSES.fantom.WFTM,"0x9C6D5a71FdD306329287a835e9B8EDb7F0F17898"]] },
    },
  },
  "creo": {
    "methodology": "TVL counted from the staking contract",
    "bsc": {
      "tvl": { "__empty": true },
      "staking": { "owner": "0x077bd3104413c555Aa985a585CE9D2174349ddc3", "tokens": ["0x9521728bF66a867BC65A93Ece4a543D817871Eb7"] },
    },
  },
  "gale": {
    "methodology": "Counts tokens on the windmill for tvl",
    "bsc": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0x0b374F3C618FF06583E7C4a1207bcaF22343737E"], "tokens": ["0x627E86E9eC832b59018Bf91456599e752288Aa97"] },
    },
  },
  "perion": {
    "ethereum": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0xf64F48A4E27bBC299273532B26c83662ef776b7e"], "tokens": ["0x60bE1e1fE41c1370ADaF5d8e66f07Cf1C2Df2268"] },
    },
  },
  "ethx": {
    "ethereum": {
      "tvl": { "owners": ["0x7b0Eff0C991F0AA880481FdFa5624Cb0BC9b10e1"], "tokens": [ADDRESSES.null,ADDRESSES.ethereum.STETH,"0x5E8422345238F34275888049021821E8E08CAa1f",ADDRESSES.ethereum.RETH] },
    },
  },
  "kinetix-derivatives-v2": {
    deadFrom: '2026-09-30',
    "kava": {
      "tvl": { "owners": ["0xB5CE30B6EBAA252bDEac2F768EF9b1e4Bdf8d120"], "tokens": [ADDRESSES.null,ADDRESSES.kava.USDt] },
    },
  },
  "aethir": {
    "ethereum": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0x3f69Bb14860f7F3348Ac8A5f0D445322143F7feE"], "tokens": ["0xbe0ed4138121ecfc5c0e56b40517da27e6c5226b"] },
    },
  },
  "reform": {
    "ethereum": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0x74ef3b69e8c475df8450eddda5dabd9b6dd17972"], "tokens": ["0xea3eed8616877F5d3c4aEbf5A799F2e8D6DE9A5E"] },
      "pool2": { "owners": ["0x74ef3b69e8c475df8450eddda5dabd9b6dd17972"], "tokens": ["0xf4e14a7766a3316d6cefbaec614c714f2d4965d8"] },
    },
  },
  "btcst": {
    "methodology": "Counts liquidty on all the Vaults through their Contracts",
    "bsc": {
      "tvl": { "owners": ["0x18a144B11feE170230177a481Ba5C2532c0279BD","0xeA17a97705BB74b2c6270830943b7663890D7ceB","0x216944bAf1182e49252223E78B783fE7d5a02223","0xDC06E57f3987feDdA1567b49791e78B4712E8A28","0x68C59C11601BcC6bc515137aD8063382446cBA77","0xb94B8e65FD03a7C5cB5bC39C604563ab8F800d21"], "tokens": [ADDRESSES.bsc.BTCB,"0x2cd1075682b0fccaadd0ca629e138e64015ba11c","0xe550a593d09fbc8dcd557b5c88cea6946a8b404a","0xba2ae424d960c26247dd6c32edc70b295c744c43"] },
      "staking": { "owners": ["0x18a144B11feE170230177a481Ba5C2532c0279BD","0xeA17a97705BB74b2c6270830943b7663890D7ceB","0x216944bAf1182e49252223E78B783fE7d5a02223","0xDC06E57f3987feDdA1567b49791e78B4712E8A28","0x68C59C11601BcC6bc515137aD8063382446cBA77","0xb94B8e65FD03a7C5cB5bC39C604563ab8F800d21"], "tokens": ["0x78650B139471520656b9E7aA7A5e9276814a38e9"] },
    },
  },
  "treasury/shibui": {
    "boba": {
      "tvl": { "owners": ["0x9596E01Ad72d2B0fF13fe473cfcc48D3e4BB0f70"], "tokens": [ADDRESSES.boba.BOBA,ADDRESSES.boba.USDT,"0xcE9F38532B3d1e00a88e1f3347601dBC632E7a82","0x3f714fe1380ee2204ca499d1d8a171cbdfc39eaa"] },
    },
  },
  "treasury/maxapy": {
    "methodology": "Counts assets held by treasury in ERC4626 vault tokens",
    "start": 1729675931,
    "ethereum": {
      "tvl": { "owner": "0x5000Ba796Fd84a0f929AF80Cfe27301f0358F268", "tokens": ["0x9847c14FCa377305c8e2D10A760349c667c367d4"] },
    },
    "polygon": {
      "tvl": { "owner": "0x91044419869d0921D682a50B41156503A4E484F6", "tokens": ["0xA02aA8774E8C95F5105E33c2f73bdC87ea45BD29","0xE7FE898A1EC421f991B807288851241F91c7e376"] },
    },
    "base": {
      "tvl": { "owner": "0x5000Ba796Fd84a0f929AF80Cfe27301f0358F268", "tokens": ["0x7a63e8fc1d0a5e9be52f05817e8c49d9e2d6efae","0xb272e80042634bca5d3466446b0c48ba278a8ae5"] },
    },
  },
  "treasury/turtle": {
    "methodology": "Sums native CRO on Treasury, NFT contracts.",
    "cronos": {
      "tvl": { "tokensAndOwners": [[ADDRESSES.null,"0x88524dca00112b9915f73a1d25cb4140897a9f53"],[ADDRESSES.null,"0x2baa455e573df4019b11859231dd9e425d885293"]] },
    },
  },
  "treasury/gale": {
    "bsc": {
      "tvl": { "owners": ["0x973Abe726E3e37bbD8501B2D8909Fa59535Babdd"], "tokens": [ADDRESSES.bsc.BUSD] },
    },
  },
  "treasury/croblanc": {
    "cronos": {
      "tvl": { "owners": ["0xb20234c33337537111f4ab6f5EcaD400134aC143"], "tokens": [ADDRESSES.cronos.WCRO_1] },
    },
  },
  "treasury/galaxygoogle": {
    "methodology": "Counts tokens on the treasury for tvl and staked GG for staking",
    "avax": {
      "tvl": { "owners": ["0xD5F922e23693e552793fE0431F9a95ba67A60A23","0xDEEdd1646984F9372Cc9D3d7E13AC1606cC2B548"], "tokens": ["0x130966628846BFd36ff31a822705796e8cb8C18D",ADDRESSES.avax.WAVAX,ADDRESSES.avax.JOE,"0xe9E8d6b6ce6D94Fc9d724711e80784Ec096949Fc"] },
    },
    "bsc": {
      "tvl": { "owners": ["0xF76C9753507B3Df0867EB02D86d07C6fFcEecaf1"], "tokens": [ADDRESSES.bsc.BUSD,"0x13Cf29b3F58f777dDeD38278F7d938401f6b260c"] },
    },
  },
  "algoblocks": {
    "methodology": "We are computing the tvl from algoblocks staking pools.",
    "bsc": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0xaC87dE420894eAA8234d288334FAec08bB46ffe7"], "tokens": ["0xfecCa80fF6DeB2B492E93df3B67f0C523Cfd3a48"] },
    },
  },
  "gmsvaults": {
    "doublecounted": true,
    "methodology": "staked gms + vault balance",
    "base": {
      "tvl": { "owners": ["0xe1515D3A8c503a0fc68015844a9fc742D1c80927"], "tokens": ["0x2D5875ab0eFB999c1f49C798acb9eFbd1cfBF63c"] },
      "staking": { "owners": ["0x3D893CC2C70242907cAac245D04C565056174EF7"], "tokens": ["0x13dE6E0290C19893949650fe6fdf9CDfFAFa6040"] },
    },
  },
  "megamble": {
    "methodology": "TVL is the native ETH held in Megamble smart contracts (game pot, player credits, and referral balances). Treasury funds distributed externally are excluded.",
    "megaeth": {
      "tvl": { "owners": ["0x051B5a8B20F3e49E073Cf7A37F4fE2e5117Af3b6","0x9F0708145BCCD1F5B16F610cB8a75A63fA4A9a24"], "tokens": [ADDRESSES.null] },
    },
  },
  "optfun": {
    "methodology": "Sum of all USDT deposits in Collateral Vault",
    "start": 6195000,
    "hyperliquid": {
      "tvl": { "owner": "0xaD7094D06818d9C0cce6D3f97E709D84f964F144", "tokens": [ADDRESSES.corn.USDT0] },
    },
  },
  "basafish": {
    "methodology": "Counts USDC and USDT held in the fund multi-sig wallet that receives user deposits.",
    "base": {
      "tvl": { "owners": ["0x7C4c871366F2Fd7ee891542fB1a0685096388824"], "tokens": [ADDRESSES.base.USDC,ADDRESSES.base.USDT] },
    },
  },
  "jelly": {
    "misrepresentedTokens": true,
    "methodology": "TVL accounts for the liquidity on Sushiswap. Staking accounts for the JELLY locked in our farming contracts",
    "ethereum": {
      "tvl": { "__empty": true },
      "pool2": { "owners": ["0xF897C014a57298DA3453f474312079cC6cB140c0","0xcC43331067234a0014d298b5226A1c22cb0ac66a"], "tokens": ["0x64C2F792038f1FB55da1A9a22749971eAC94463E"] },
    },
  },
  "aurora-plus": {
    "methodology": "Aurora tokens locked in staking contract",
    "aurora": {
      "tvl": { "owners": ["0xf075c896cbbb625e7911e284cd23ee19bdccf299"], "tokens": [ADDRESSES.aurora.AURORA] },
    },
  },
  "dexio-protocol": {
    "methodology": "TVL counts staked DEXI coins on the platform itself. CoinGecko is used to find the price of tokens in USD.",
    "polygon": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0x6e17539F792A31F39cEEc0BcaB4079032523e3c7","0x233a2901EB51380E7Bf30fA3D31d4c326471B489","0x0C693035837C52Da8c2A4505bdf0f2aC43f9909C","0xA17c08d8FC00481A937ecE7FDF5C94082bdFFE17"], "tokens": ["0x65ba64899c2c7dbfdb5130e42e2cc56de281c78b"] },
    },
    "kava": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0xB8e29c001E41Bc3A3dF7E1A549bdd898640189F5","0x732Bb01c38b7092eB554A7779ad5F7BCd3430266","0x5a4C7C9d3126C57CDDc7856dfA085e5B775ce212","0x6FA2d43f7D766Fd9b2990426a06Bb24B4FBcE959"], "tokens": ["0xd22a58f79e9481d1a88e00c343885a588b34b68b"] },
    },
  },
  "hotfries": {
    "bsc": {
      "tvl": { "owners": ["0x849741B79bc1618b46CF9ec600E94E771DEde601"], "tokens": [ADDRESSES.bsc.BUSD] },
    },
  },
  "dreamdex": {
    "methodology": "dreamDEX is a central limit order book (CLOB) spot exchange on Somnia. TVL is the base and quote token balances held on-chain by each market's SpotPool (resting-order principal plus internal ERC20Vault balances, including market-maker deposits) and its SpotStopOrderRegistry (native SOMI that funds stop-order execution). Base assets SOMI (native), USDC.e, WBTC and WETH are priced by DefiLlama. The quote asset USDso is a USD-pegged stablecoin backed 1:1 by FraxUSD (bridged via LayerZero).",
    "somnia": {
      "tvl": { "tokensAndOwners": [[ADDRESSES.somnia.USDC,"0x47fD2f18426f67106DBaC82F6d21D446c5F2120b"],[ADDRESSES.somnia.USDC,"0xD53E3F3b73513F2147377ef8f573f649cF60100c"],["0xC5098b3cA516784323872F17235fa074E167D3D2","0x25bfF6B7B5E2243424F38E75de7ab03C0522a5EA"],["0xC5098b3cA516784323872F17235fa074E167D3D2","0xed32F048D6a47923D38eCeD868d6f8b0eB4852bd"],[ADDRESSES.somnia.WETH,"0xa936da11B57b50A344e1293AAaE5232885ea2bDE"],[ADDRESSES.somnia.WETH,"0x9653a7355849B7691802A6AA49fDe18eF5ba633d"]], "owners": ["0x035De7403eac6872787779CCA7CCF1b4CDb61379","0x68c8f6fb1EA19A28F25358Ff00b8Ed8E1216df30","0x47fD2f18426f67106DBaC82F6d21D446c5F2120b","0xD53E3F3b73513F2147377ef8f573f649cF60100c","0x25bfF6B7B5E2243424F38E75de7ab03C0522a5EA","0xed32F048D6a47923D38eCeD868d6f8b0eB4852bd","0xa936da11B57b50A344e1293AAaE5232885ea2bDE","0x9653a7355849B7691802A6AA49fDe18eF5ba633d"], "tokens": ["0x00000022dA000002656c64D9eA6011ea952D008A",ADDRESSES.null] },
    },
    // Somnia Tokyo (chainId 50321): spot SpotPools + their SpotStopOrderRegistries. Tokens are the Hyperlane synthetics of the Somnia mainnet assets
    "somnia_tokyo": {
      "tvl": { "owners": ["0xe2bee2309eec9c67754c306b5e070a158c99773a","0x936c3b93765ac6a930e1057f58eab091ef128238","0x7ff6542baf5afd01aeab8d5eed0f1598ebc33677","0x96466705350c01f4703b8215d4f0cfddbe0902c1","0xdbe4760c5bb086ae15d2bf8cc9b0caf3a22f7902","0xae926350d7759f4c432077bd0bcdba4a6eda8769","0xc517171260d7968ae9e8fec54f71372a7bfb65c6","0x726d757829ea537b777f5a805d9ccf02a1f9451e","0x84e2e5d6d55bd327bc9835441621d657c29826b4","0x9538c6a87328a5388dc5d4a83efac242d0454884"], "tokens": [ADDRESSES.somnia_tokyo.USDso,ADDRESSES.somnia_tokyo.WETH,ADDRESSES.somnia_tokyo.WBTC,ADDRESSES.somnia_tokyo.USDC,ADDRESSES.somnia_tokyo.USDT,ADDRESSES.null] },
    },
  },
  "dreamdex-perps": {
    "methodology": "dreamDEX perpetuals on Somnia Tokyo. TVL is the USDso collateral held by the shared MarginBank (trader margin for every perp market) and by the insurance fund.",
    "somnia_tokyo": {
      "tvl": { "owners": ["0xde96cbc9b72fb7317f8c4f1005fbb41fe8df582a","0x5ea6b16aba789d870c3f282a4998deb72a063400"], "tokens": [ADDRESSES.somnia_tokyo.USDso] },
    },
  },
  "instrumental": {
    "methodology": "Instrumental can be LP'ed and LP can be staked or locked (pool2s). Plus STRM itself can be locked against veSTRM (staking). Vaults coming soon.",
    "ethereum": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0x62ae88697782f474b2537b890733cc15d3e01f1d"], "tokens": ["0x0edf9bc41bbc1354c70e2107f80c42cae7fbbca8"] },
      "pool2": { "owners": ["0xc5124896459d3c219be821d1a9146cd51e4bc759","0x4f4f6b428af559db1dbe3cb32e1e3500deffa799"], "tokens": ["0xb301d7efb4d46528f9cf0e5c86b065fbc9f50e9a"] },
    },
  },
  "ubi-poh": {
    "methodology": "UBI/ETH and UBI/DAI LP can be staked in a uni-v2 pool2 contract",
    "ethereum": {
      "tvl": { "__empty": true },
      "pool2": { "owners": ["0xf9ae19cf447b3560afc407d9aac9e2007d4efe43","0x81c071e795ce29eb155c9818f06786640d0adb2b"], "tokens": ["0xea7952fac7ff6e997d895c1566599b86b91444c0","0xe632ded5195e945a31f56d674aab0c0c9e7e812c"] },
    },
  },
  "sparkdex-perps": {
    "flare": {
      "tvl": { "owners": ["0x74DA11B3Bb05277CF1cd3572a74d626949183e58"], "tokens": [ADDRESSES.flare.WFLR,ADDRESSES.flare.sFLR,ADDRESSES.morph.USDT0,ADDRESSES.flare.FXRP] },
    },
  },
  "corex": {
    "methodology": "Corex Markets TVL includes trader collaterals held in the Markets contract during active trades, plus vaults liquidity that backs trader profits and losses.",
    "core": {
      "tvl": { "owners": ["0xb212b1E9b00aD54fB5419E6231E0b4300dB9F40F","0xE82A6936CC50EBA10e424843CC348b9794244051","0xB42942DecDEE7ac9b2b1bb4bd2fE6a5DC7ae448f"], "tokens": [ADDRESSES.core.USDT,ADDRESSES.core.WCORE] },
    },
  },
  "alphasec-bridge": {
    "methodology": "TVL is the total value of tokens locked in the AlphaSec bridge gateway contracts on Kaia L1.",
    "klaytn": {
      "tvl": { "tokensAndOwners": [[ADDRESSES.null,"0xF31CE581A8440f0f4850eDEb343a28372572a088"],["0xd077a400968890eacc75cdc901f0356c943e4fdb","0x483A9ed25747711F38778a69d4d99b7e5365e506"],["0x98a8345bb9d3dda9d808ca1c9142a28f6b0430e1","0x483A9ed25747711F38778a69d4d99b7e5365e506"],["0x02cbe46fb8a1f579254a9b485788f2d86cad51aa","0x483A9ed25747711F38778a69d4d99b7e5365e506"],["0x18bc5bcc660cf2b9ce3cd51a404afe1a0cbd3c22","0x483A9ed25747711F38778a69d4d99b7e5365e506"],["0x15d9f3ab1982b0e5a415451259994ff40369f584","0x483A9ed25747711F38778a69d4d99b7e5365e506"]] },
    },
  },
  "alpacacity": {
    "methodology": "Counts liquidity on the Farms through AlpacaFarm Contracts; and there are Staking and Pool2 parts only. We export the comunity amount as Treasury Part",
    "ethereum": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0x741Cee6e4Bd99Df866ab0dD0D0C0b5ED7033344A"], "tokens": ["0x7cA4408137eb639570F8E647d9bD7B7E8717514A"] },
      "pool2": { "owners": ["0x217a7D0Ac6573b0f013e12f92B6d5B250FA15D97"], "tokens": ["0x441f9e2c89a343cefb390a8954b3b562f8f91eca"] },
    },
    "bsc": {
      "staking": { "owners": ["0xa24FBFE379Ecb914c205BE4d9214592F64194059"], "tokens": ["0xc5E6689C9c8B02be7C49912Ef19e79cF24977f03"] },
      "pool2": { "owners": ["0x25B0dc84b62D7e2bd4eBba0Dda6C25E3e7c0D717","0x03625c4156A010065D135A18123a9e25FF5AEd12"], "tokens": ["0x4cC442220BE1cE560C1f2573f8CA8f460B3E4172","0x837cD42282801E340f1F17AAdf3166fEE99fb07c"] },
    },
  },
  "chapool": {
    "methodology": "TVL: USDT balance held by ChapoolEarnVault (1:1 custody; CPP rewards by weighted share). Staking: CPOT locked in VeCPOTLocker for veCPOT boost (up to +5% CPP rate).",
    "op_bnb": {
      "tvl": { "owners": ["0xA8C48A4443292a903BbAD19270dD268B9d42a546"], "tokens": [ADDRESSES.op_bnb.USDT] },
      "staking": { "owners": ["0xFACd2BB6332efDC116c48F4E952DF1a9515c8102"], "tokens": ["0x549d576069099F524A42ABa0b7CcB1b9b148B505"] },
    },
  },
  "tranche": {
    "start": "2021-05-18",
    "ethereum": {
      "tvl": { "owners": ["0x05060F5ab3e7A98E180B418A96fFc82A85b115e7","0xAB4235a9ACf00A45557E90F7dB127f3b293cA45A"], "tokens": ["0x39aa39c021dfbae8fac545936693ac917d5e7563","0x5d3a536E4D6DbD6114cc1Ead35777bAB948E3643","0x0AeE8703D34DD9aE107386d3eFF22AE75Dd616D1","0xccf4429db6322d5c611ee964527d42e5d685dd6a","0xface851a4921ce59e912d19329929ce6da6eb0c7"] },
    },
    "fantom": {
      "tvl": { "owners": ["0xe572401aFa7405Ea8EBf657D2b2Ed0Bce0bCf288"], "tokens": ["0x637ec617c86d24e421328e6caea1d92114892439","0x0a0b23d9786963de69cb2447dc125c49929419d8","0xef0210eb96c7eb36af8ed1c20306462764935607","0x0dec85e74a92c52b7f708c4b10207d9560cefaf0","0x2c850cced00ce2b14aa9d658b7cad5df659493db"] },
    },
    "avax": {
      "tvl": { "owners": ["0x50F0C239f51d470BFDEb2E76E0E76D4344D89D6B"], "tokens": ["0xd45b7c061016102f9fa220502908f2c0f1add1d7","0x47afa96cdc9fab46904a55a6ad4bf6660b53c38a","0x46a51127c3ce23fb7ab1de06226147f446e4a857","0x532e6537fea298397212f09a61e03311686f548e","0xdfe521292ece2a4f44242efbcd66bc594ca9714b","0x686bef2417b6dc32c50a3cbfbcc3bb60e1e9a15d","0x53f7c5869a859f0aec3d334ee8b4cf01e3492f21"] },
    },
    "polygon": {
      "tvl": { "owners": ["0x03f44E563dD447449F48f8103b5dF70aFf7CF577"], "tokens": ["0x1a13f4ca1d028320a707d99520abfefca3998b7f","0x8df3aad3a84da6b69a4da8aec3ea40d9091b2ac4","0x27f8d03b3a2196956ed754badc28d73be8830a6e"] },
    },
  },
  "derify": {
    "bsc": {
      "tvl": { "owners": ["0x75777494496f6250DdB9A1B96a6203e219d3698f"], "tokens": [ADDRESSES.bsc.BUSD] },
    },
  },
  "openoracle": {
    "methodology": "TVL is the ETH, USDC and other supported tokens held by the openOracle contracts on Base.",
    "base": {
      "tvl": {
        "owners": ["0xa731450131bE0120420e211a35704A19382489fb", "0x0cf849531f77E4bfE2d869db5b3F9Bca83d68626"],
        "tokens": [
          ADDRESSES.null,
          ADDRESSES.base.USDC,
          ADDRESSES.base.cbBTC,
          ADDRESSES.base.SOL,
          "0xcb585250f852C6c6bf90434AB21A00f02833a4af", // cbXRP
          "0xB2000000000000000000008501b13360000cb2EC", // cbZEC
          "0xb20000000000000000000078ee7ce2fE4908108C", // NVDAc
          "0xb2000000000000000000008bC8786B856E61707C", // METAc
          "0xb200000000000000000000C2e324d24d7eEcd1fb", // AAPLc
          "0xb2000000000000000000002D0BA3164cc74f58B7", // GOOGLc
          "0xb200000000000000000000d9192b6B456483C2E8", // AMZNc
          "0xB200000000000000000000Ab99cFa739E253872B", // MSFTc
          "0xb2000000000000000000004884b426556b92883d", // MSTRc
          "0xb200000000000000000000397293Cb8cda9a10c5", // SNDKc
          "0xb2000000000000000000007b9fcbd005511aCBd5", // SPCXc
          "0xb2000000000000000000001e800a7f5189430cD0", // TSLAc
          "0xb20000000000000000000016e38FD364d271Ba28", // ANTc
          "0xb200000000000000000000EdD89A22DAA6Fc7810", // IVVc
          "0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42", // EURC
          "0xe904AEA5E1b110c9174728fA2efFc8aeD19E98Ef", // PAXG
          "0xB166E8B140D35D9D8226E40C09f757BAC5A4d87d", // NPC
          "0xB200000000000000000000bdb78b7B145fB15d7F", // QUADRA
          "0x4ed4E862860beD51a9570b96d89aF5E1B0Efefed", // DEGEN
          "0xB200000000000000000000cFbdF64a8706a94a01", // BLUECHIP
        ],
      },
    },
  },
  "linehub-perps": {
    "linea": {
      "tvl": { "owners": ["0xC94cFd8F4fB8Ef3EB360Ec92e2A9Ca969Cadf095","0x00744A65cFC59ACBa312Ade7ABf77379A041Ae26"], "tokens": [ADDRESSES.null,ADDRESSES.linea.USDC] },
    },
  },
  "zeno": {
    "start": "2024-03-13",
    "metis": {
      "tvl": { "owner": "0xFaEee486F4A53cdBEaBE37216bcf1016eB4E52D6", "tokens": [ADDRESSES.metis.WETH,ADDRESSES.metis.m_USDC,ADDRESSES.metis.m_USDT] },
    },
  },
  "vest": {
    "methodology": "Total USDC locked in the Vest Exchange.",
    "start": "2024-03-17",
    "era": {
      "tvl": { "owners": ["0xf7483A1464DeF6b8d5A6Caca4A8ce7E5be8F1F68","0x7ccF5BbeC69c790D27dA3b5398B9e0d6D6EeC9F3","0xf0bcF4eDe69e5cb0EB1c9E35b4d408a5e7fdA56b"], "tokens": [ADDRESSES.era.USDC] },
    },
    "base": {
      "tvl": { "owners": ["0xE80F92077131b9890599E418AE323de71cE1C35a","0x32d95F243F9E2c1344E4BAa91a8D32711527ef7e"], "tokens": [ADDRESSES.base.USDC] },
    },
    "optimism": {
      "tvl": { "owners": ["0xE80F92077131b9890599E418AE323de71cE1C35a"], "tokens": [ADDRESSES.optimism.USDC_CIRCLE] },
    },
    "ethereum": {
      "tvl": { "owners": ["0xE80F92077131b9890599E418AE323de71cE1C35a"], "tokens": [ADDRESSES.ethereum.USDC] },
    },
    "polygon": {
      "tvl": { "owners": ["0xE80F92077131b9890599E418AE323de71cE1C35a"], "tokens": [ADDRESSES.polygon.USDC_CIRCLE] },
    },
    "arbitrum": {
      "tvl": { "owners": ["0x80C526d1c2fddADB3Cd39810cd7A79E07b0EDa00"], "tokens": [ADDRESSES.arbitrum.USDC_CIRCLE] },
    },
    "bsc": {
      "tvl": { "owners": ["0xef14da66876476C1A75dC057343B97b6Bd372c41"], "tokens": [ADDRESSES.bsc.USDC] },
    },
  },
  "unifi-protocol-staking": {
    "timetravel": false,
    "misrepresentedTokens": true,
    "harmony": {
      "tvl": { "__empty": true },
    },
    "icon": {
      "tvl": { "__empty": true },
    },
    "ontology": {
      "tvl": { "__empty": true },
    },
    "tron": {
      "tvl": { "__empty": true },
    },
    "iotex": {
      "tvl": { "__empty": true },
    },
  },
  "kerne-protocol": {
    "methodology": "TVL is the USDC reserve held by Kerne's Peg Stability Module (PSM) contracts on Base, which back all circulating kUSD 1:1. kUSD is minted 1:1 from USDC through the live mint PSM (0xaBDE1138) and redeemed 1:1 back to USDC through the redeem PSM (0xFf3025ec); a prior mint PSM (0x07eBb486) still retains USDC from earlier mints. All PSM USDC reserves are summed; the kUSD supply itself is not added (that would double count). This matches the published headline TVL at kerne.fi/api/stats. The v1 KerneVault is intentionally excluded: it has been superseded by a v2 redeploy, its deposits are disabled, and its totalAssets() reports off-chain balances that are not part of the on-chain PSM reserves.",
    "base": {
      "tvl": { "owners": ["0xaBDE1138aa1Ce88d1dF06422C0c3b05D70569803","0x07eBb486e11BD217e6085eb5ab663e4517595993","0xFf3025ec18e301855aB0f36Ec6ECa115a29A5Fbc"], "tokens": [ADDRESSES.base.USDC] },
    },
  },
  "allspark": {
    "methodology": "allspark counts the staking values as tvl",
    "zklink": {
      "tvl": { "owners": ["0xD06B5A208b736656A8F9cD04ed43744C738BD8A9"], "tokens": [ADDRESSES.null] },
    },
  },
  "bogged": {
    "bsc": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0xc3ab35d3075430f52D2636d08D4f29bD39a18B65","0xcD48268d66068963242681Ed7ca39d349Fb690B9","0x2F0596b989d79fda9b0A89F57D982ea02f8D978B"], "tokens": ["0xb09fe1613fe03e7361319d2a43edc17422f36b09"] },
      "pool2": { "owners": ["0x2F0596b989d79fda9b0A89F57D982ea02f8D978B","0xc3ab35d3075430f52D2636d08D4f29bD39a18B65"], "tokens": ["0xdD901faf9652D474b0A70263E13DA294990d49AE"] },
    },
  },
  "nftb": {
    "methodology": "TVL comes from the Staking Vaults and Launchpad Tiers",
    "bsc": {
      "tvl": { "tokensAndOwners": [["0xde3dbbe30cfa9f437b293294d1fd64b26045c71a","0x0158aF415642A0879802cdb2e1347f0Af1b47eF9"],["0xde3dbbe30cfa9f437b293294d1fd64b26045c71a","0x1240F9904c02d7e48FF03a7C71894bF2530838EB"],["0xde3dbbe30cfa9f437b293294d1fd64b26045c71a","0x50D888179581D540753Aa6E2B6fe5EDCa594158a"],["0xde3dbbe30cfa9f437b293294d1fd64b26045c71a","0xB634a7f635C6367C7F07485363750C09184Fd3F4"],["0xde3dbbe30cfa9f437b293294d1fd64b26045c71a","0x45994757C035892AE66b91925a4Cf561D6aa66f6"],["0xde3dbbe30cfa9f437b293294d1fd64b26045c71a","0x1b5A0D734786ef666abCDfD4153f3EaB9062a1F8"],["0xde3dbbe30cfa9f437b293294d1fd64b26045c71a","0x1386FdB83a0Ce87E146E8BCF807F2B969D29A97a"],["0xde3dbbe30cfa9f437b293294d1fd64b26045c71a","0x3a154b615447CD79D5617CD864d693e9CdD95685"],["0xde3dbbe30cfa9f437b293294d1fd64b26045c71a","0x44D86d4DE4bAe10c85Da7C7D2CDC3333b4b515C8"],["0xf81628edeb110a73c016ab7afa57d80afae07f59","0xC5d72B45C09d2509e66F78D19BfA3B5DD7C04f5a"],["0xf81628edeb110a73c016ab7afa57d80afae07f59","0x3213F00f2aa67BdC6eCF1502C99cCA044C87690F"],["0xf81628edeb110a73c016ab7afa57d80afae07f59","0x3746ff9590A1ca9bC9a2067481324a75d3C528Ef"],["0x22168882276e5d5e1da694343b41dd7726eeb288","0x01ba0f95Ca1Ba5Dd9981398fE79103F058381B12"],["0x22168882276e5d5e1da694343b41dd7726eeb288","0x83ed2A12943c67e66f4084368A07F2B51CbF5e51"],["0x22168882276e5d5e1da694343b41dd7726eeb288","0x3314CfD1c5538c7521790347FA129ec23FEDED4E"],["0xE69cAef10A488D7AF31Da46c89154d025546e990","0x40F75a74D725e31aD2E609c11068931B64e30b8D"],["0xE69cAef10A488D7AF31Da46c89154d025546e990","0x8040ddeAf7f5F961e1F7B82d434541EA4215c42E"],["0xE69cAef10A488D7AF31Da46c89154d025546e990","0xe88933A9F3aeBf01eB2EEb6E77040DbB924f2698"],["0x205f93cd558aac99c4609d0511829194b5405533","0xD260D4Ca6d00386a23acA47ACE37217b23F37582"],["0x205f93cd558aac99c4609d0511829194b5405533","0x1Aa2E43Ff8591865b0575E905331da2Bb6C0FfEE"],["0x205f93cd558aac99c4609d0511829194b5405533","0x4915B0b43a0B8ccbec1cB8EE4112EF3644F75Df6"]] },
    },
  },
  "vanillaFinance": {
    "bsc": {
      "tvl": { "owners": ["0x994B9a6c85E89c42Ea7cC14D42afdf2eA68b72F1","0xaAd5005D2EF036d0a8b0Ab5322c852e55d9236cF"], "tokens": [ADDRESSES.bsc.USDT] },
    },
  },
  "foxify": {
    "methodology": "Counts the totalSupply of Foxify protocol tokens and totalAssets from Arbitrum contract",
    "sonic": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0xBD87A909F9A40FdaD6D9BE703E89A0383064D0Ab","0x3725B740b33E75898e4e2E616E9BB519884edd37"], "tokens": ["0x261dfa2528dfa19011f10b168c856e02baaf0eb6"] },
    },
    "arbitrum": {
      "tvl": { "owners": ["0xe5a4f22fcb8893ba0831babf9a15558b5e83446f"], "tokens": [ADDRESSES.arbitrum.USDC_CIRCLE] },
    },
  },
  "rss3-staking": {
    "hallmarks": [["2024-03-10","Mainnet Alpha Staking Launch"]],
    "rss3_vsl": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0x28F14d917fddbA0c1f2923C406952478DfDA5578"], "tokens": [ADDRESSES.optimism.OP] },
    },
  },
  "veil": {
    "methodology": "TVL counts assets held in Veil Cash privacy pools on Base, including the active WETH and USDC pools and the V13 multi-asset pool. Legacy pool addresses are retained solely for historical TVL. VEIL staking is reported separately.",
    "base": {
      "tvl": { "tokensAndOwners": [[ADDRESSES.null,"0x6c206B5389de4e5a23FdF13BF38104CE8Dd2eD5f"],[ADDRESSES.null,"0xC53510D6F535Ba0943b1007f082Af3410fBeA4F7"],[ADDRESSES.null,"0x844bB2917dD363Be5567f9587151c2aAa2E345D2"],[ADDRESSES.null,"0xD3560eF60Dd06E27b699372c3da1b741c80B7D90"],[ADDRESSES.null,"0x9cCdFf5f69d93F4Fcd6bE81FeB7f79649cb6319b"],[ADDRESSES.base.USDC,"0xA4dB5eC5d0a2ee01CcD8D6e2e53224CF4E81A9b3"],[ADDRESSES.optimism.WETH_1,"0x293dcda114533ff8f477271c5ca517209ffdeee7"],[ADDRESSES.base.USDC,"0x5c50d58E49C59d112680c187De2Bf989d2a91242"],[ADDRESSES.base.cbBTC,"0xe995948AF4bD6FAB2a6Fb5627FD4f7Db5d9E9171"],[ADDRESSES.base.AERO,"0xe995948AF4bD6FAB2a6Fb5627FD4f7Db5d9E9171"],["0x22aF33FE49fD1Fa80c7149773dDe5890D3c76F3b","0xe995948AF4bD6FAB2a6Fb5627FD4f7Db5d9E9171"],["0xacfE6019Ed1A7Dc6f7B508C02d1b04ec88cC21bf","0xe995948AF4bD6FAB2a6Fb5627FD4f7Db5d9E9171"]] },
      "staking": { "owners": ["0x3225b5a7c842cC227C773636F5C574443C62bb86", "0xe995948AF4bD6FAB2a6Fb5627FD4f7Db5d9E9171"], "tokens": ["0x767A739D1A152639e9Ea1D8c1BD55FDC5B217D7f"] },
    },
  },
  "stipend": {
    deadFrom: "2023-08-01", // abandoned?
    "kava": {
      "tvl": { "owners": ["0xfc30fE377f7E333cC1250B7768107a7Da0277c44"], "tokens": [ADDRESSES.kava.WKAVA] },
    },
  },
  "taikodrips": {
    "methodology": "We count the TVL on the Taiko token in the farming contract.",
    "taiko": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0xf90209C44dBf5Fa3d40ac85a008206b5A8c24899"], "tokens": [ADDRESSES.taiko.TAIKO] },
    },
  },
  "freeliquid": {
    "methodology": "Counts liquidity on the Save through StakingReward Contracts",
    "ethereum": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0x5E4935fe0f1f622bfc9521c0e098898e7b8b573c","0x975Aa6606f1e5179814BAEf22811441C5060e815"], "tokens": ["0xffed56a180f23fd32bc6a1d8d3c09c283ab594a8"] },
      "pool2": { "owners": ["0x001F7C987996DBD4f1Dba243b0d8891D0Bf693A2","0x34e2B546D1819fE428c072080829028aF36540DD"], "tokens": ["0xA8216F6eb1f36E1dE04D39C3BC7376D2385f3455","0x85790C03400b7F6d35895dBB7198c41ecDe4a7F7","0xeDf7a6fB0d750dd807375530096Ebf2e756eaEE0","0x481c830edC1710E06e65c32bd7c05ADd5516985b","0xc869935EFE9264874BaF7940449925318f193322","0xF03756E7a2B088A8c5D042C764184E8748dFA10d","0x6E35996aE06c45E9De2736C44Df9c3f1aAb781af","0xeC314D972FC771EAe56EC5063A5282A554FD54a2"] },
    },
  },
  "roseonx": {
    "hallmarks": [["2023-10-16","RoseonX Launch"]],
    "arbitrum": {
      "tvl": { "owners": ["0x832f80e93c77966dd343810c254f10ad58d9876d"], "tokens": [ADDRESSES.arbitrum.USDC] },
      "staking": { "owners": ["0x42fa477A24d5471A24b798d5B4d9eC3a2C3dD49a"], "tokens": ["0xDC8184ba488e949815d4AAfb35B3c56ad03B4179"] },
    },
  },
  "exodia": {
    "methodology": "Counts tokens on the treasury for TVL and staked EXOD for staking",
    "fantom": {
      "tvl": { "owners": ["0x6a654d988eebcd9ffb48ecd5af9bd79e090d8347"], "tokens": ["0xfb98b335551a418cd0737375a2ea0ded62ea213b","0x8d11ec38a3eb5e956b052f67da8bdc9bef8abf3e",ADDRESSES.fantom.WFTM,"0x91fa20244fb509e8289ca630e5db3e9166233fdc"] },
      "staking": { "owners": ["0x8b8d40f98a2f14e2dd972b3f2e2a2cc227d1e3be"], "tokens": ["0x3b57f3feaaf1e8254ec680275ee6e7727c7413c7"] },
    },
  },
  "molten-network": {
    "arbitrum": {
      "tvl": { "owners": ["0x5a6f8ea5e1028C80CB98Fd8916afBBC4E6b23D80","0xE1d32C985825562edAa906fAC39295370Db72195"], "tokens": [ADDRESSES.arbitrum.WETH,ADDRESSES.arbitrum.USDC_CIRCLE] },
    },
  },
  "boltz": {
    "methodology": "TVL accounts for current Boltz RBTC balance on Rootstock and tBTC balance on Arbitrum",
    "rsk": {
      "tvl": { "owner": "0x1Bdf482F5da32ef51c20D9A94960385c5be9AaB7", "tokens": [ADDRESSES.null] },
    },
    "arbitrum": {
      "tvl": { "owner": "0xa6d0956216da39aa1989066a9b22b64c30924dcd", "tokens": ["0x6c84a8f1c29108F47a79964b5Fe888D4f4D0dE40"] },
    },
  },
  "wbrockstaking": {
    "methodology": "Wrapped Bitrock tokens locked in staking contract",
    "bitrock": {
      "tvl": { "owners": ["0x1a71F508d536c7Ab1D1B53a5D261abD494524C96"], "tokens": [ADDRESSES.bitrock.WBR] },
    },
    "ethereum": {
      "tvl": { "owners": ["0x46363C31Be0c677Bd6F3eD429686753794ee8b97"], "tokens": [ADDRESSES.bitrock.BR] },
    },
  },
  "sfi": {
    "ethereum": {
      "tvl": { "owners": ["0xd8831608954c7C4044938aC76E32dA81d692f0a6"], "tokens": ["0x018008bfb33d285247A21d44E50697654f754e63","0x98C23E9d8f34FEFb1B7BD6a91B7FF122F4e16F5c","0x23878914EFE38d27C4D67Ab83ed1b93A74D4086a"] },
    },
  },
  "basis-cash": {
    "ethereum": {
      "tvl": { "tokensAndOwners": [[ADDRESSES.ethereum.DAI,"0xEBd12620E29Dc6c452dB7B96E1F190F3Ee02BDE8"],[ADDRESSES.ethereum.sUSD,"0xdc42a21e38c3b8028b01a6b00d8dbc648f93305c"],[ADDRESSES.ethereum.USDT,"0x2833bdc5B31269D356BDf92d0fD8f3674E877E44"],[ADDRESSES.ethereum.USDC,"0x51882184b7F9BEEd6Db9c617846140DA1d429fD4"],["0xdf5e0e81dff6faf3a7e52ba697820c5e32d806a8","0xC462d8ee54953E7d7bF276612b75387Ea114c3bf"]] },
    },
  },
  "baseprotocol": {
    "misrepresentedTokens": true,
    "methodology": "Counts liquidty on the staking and pool2s only",
    "ethereum": {
      "tvl": { "__empty": true },
      "staking": { "owners": ["0x15AE3846d7183Ba27Ad5772FeC55aeeFdd365975","0x6f29466949de9E9Fb906193b97916739Fa982cB5","0x1EF25079FB3F74856A31EF45dD925D203B168721","0x32260d3574E1c698Eb728Ac1E69DCf33f581C25b","0x84f0b803c7EA123fd1eE3e7Dd7aA6552f65dAc88"], "tokens": ["0x07150e919b4de5fd6a63de1f9384828396f25fdc"] },
      "pool2": { "owners": ["0x84f0b803c7EA123fd1eE3e7Dd7aA6552f65dAc88","0xef73903956E599611bF36aC1F209045544AAD423","0x6D075dF51cdF493FB3AA09f33166a9815339b206","0x3fa7D6dC3836B03d8766BBf5054ac0C2AcaB3Ae9"], "tokens": ["0xdE5b7Ff5b10CC5F8c95A2e2B643e3aBf5179C987"] },
    },
  },
  "crafting": {
    "methodology": "Counts tvl of all the Assets staked through Staking Contracts",
    "ethereum": {
      "tvl": { "owners": ["0x9353177049757A21f19a28C3055c03871e6428cf","0xF70A76AfFD4c368eD16a2593C4D9FAee3562a4Ba","0x321Fd763B8220b5697E41862AcAa41AeB1e2556d","0xF70A76AfFD4c368eD16a2593C4D9FAee3562a4Ba"], "tokens": [ADDRESSES.null,ADDRESSES.ethereum.WBTC,ADDRESSES.ethereum.USDT,"0xBC4CA0EdA7647A8aB7C2061c2E118A18a936f13D"] },
    },
    "aurora": {
      "tvl": { "owners": ["0xB0D10De43eb7D6F43e376aA5dA9022A9baB4313C","0x508df5aa4746bE37b5b6A69684DfD8BDC322219d"], "tokens": [ADDRESSES.aurora.AURORA,ADDRESSES.aurora.NEAR] },
    },
  },
  "lachainBridge": {
    "polygon": {
      "tvl": { "owners": ["0xE372D290F83c7487bdc925ddA187671bfF9e347b","0x82E4d5d7F36a22f2FEaaF87eCcDcDA7e0EFc98C3"], "tokens": [ADDRESSES.polygon.USDT,ADDRESSES.null] },
    },
    "bsc": {
      "tvl": { "owners": ["0xC926f267418d69147c88Edf88e93E78F2153f923","0x6571DD15430a455118EC6e24Dc7820489ED7019b"], "tokens": [ADDRESSES.bsc.USDT,ADDRESSES.null] },
    },
    "ethereum": {
      "tvl": { "owners": ["0xc7fc91a0a93d570738b2af6efb1595c3183809d7","0xAB49eb8Ca42f42fd7e8b745F2CC5BeDfb78d2D3E"], "tokens": [ADDRESSES.ethereum.USDT,ADDRESSES.null] },
    },
    "avax": {
      "tvl": { "owners": ["0xD4aE8F772dcf2e20b103c740AfD9D9f9E78dbfFC","0x8783256443217856B716464A068aabdecc3F0b95"], "tokens": [ADDRESSES.avax.USDt,ADDRESSES.null] },
    },
    "fantom": {
      "tvl": { "owners": ["0x012cebA65fD071473a9E0d3C5048702734a1eE5e","0x73Ec53a1Ee3Ea275D95212b41Dcce8cb9e0206Cd"], "tokens": ["0x049d68029688eabf473097a2fc38ef61633a3c7a",ADDRESSES.null] },
    },
    "arbitrum": {
      "tvl": { "owners": ["0xD4aE8F772dcf2e20b103c740AfD9D9f9E78dbfFC","0x43d92690D302C0e9f2fBD624eb9589F52b5AD115"], "tokens": [ADDRESSES.arbitrum.USDT,ADDRESSES.null] },
    },
    "harmony": {
      "tvl": { "owners": ["0x0A19afbE4519A40Df3b48BE46EDc0720724B4A6B","0x5DDDc78C8a59CeD4d25a8FD96BF9D9FdA561D0FF"], "tokens": ["0x3c2b8be99c50593081eaa2a724f0b8285f5aba8f",ADDRESSES.null] },
    },
    "heco": {
      "tvl": { "owners": ["0xbBF0b12A0Be425Db284905A3Cb0Ab72b178b6A4F","0x334d6D6c5EaE4bf5ec7De39a1547e6bDBdDcfbf3"], "tokens": [ADDRESSES.heco.USDT,ADDRESSES.null] },
    },
  },
  "brokoli": {
    "methodology": "Counts liquidty on the staking and pool2 only",
    "ethereum": {
      "tvl": { "__empty": true },
      "pool2": { "owners": ["0xd723e387D4B8a45d19C25a2e919F510C8B65eFe1","0x8C9e9635861b2C8A9C92D8319AfA2C2c6324b671"], "tokens": ["0xEBd17511F46A877199Ff08f0eA4f119c9b4Aea50"] },
    },
    "bsc": {
      "staking": { "owners": ["0x6A4fab0070f2402F00f12D54250E47BcE36c4F4e"], "tokens": ["0x66cafcf6c32315623c7ffd3f2ff690aa36ebed38"] },
      "pool2": { "owners": ["0x58351236275E6f378BB2211B9fd623fd6E5e9D17","0x9B937aB45Bab1e8CC4590eCF55dC5577caF89dE1"], "tokens": ["0x0e537bb44eb6064D12326fF2543d918e9b9a5482"] },
    },
  },
  "dicemoon": {
    methodology: 'USDC held by the DiceMoonTables escrow contract on Base: buy-ins of games in progress and winnings not yet claimed. The operator never takes custody - stakes go wallet -> escrow -> winners.',
    "base": {
      "tvl": { "owners": ["0x0bc585e3c8c47EE507C873eC994b14fC7883793d"], "tokens": [ADDRESSES.base.USDC] },
    },
  },
  "astro-fun": {
    methodology: "Counts the USDG held by the Astro BankrollVault on Robinhood Chain: the liquidity provided by LPs to the bankroll (ERC-4626 ASTROLP), the players' withdrawable balances, and the stakes wagered in the round currently in play.",
    "robinhood": {
      "tvl": { "owners": ["0x58D2f2D46af20C357885d540A9c02fDD791Ee1CF"], "tokens": [ADDRESSES.robinhood.USDG] },
    },
  },
  "deepstate": {
    methodology: "TVL is the value of USDG, NVDA, and DEEP held by the Deepstate router as collateral for resting orders or as matched proceeds awaiting maker claims.",
    "robinhood": {
      "tvl": { "owners": ["0x6cf19308C22FC82ea620Fa0B3E94948d20f27B96"], "tokens": [ADDRESSES.robinhood.USDG, ADDRESSES.robinhood.NVDA] },
      "staking": { "owners": ["0x6cf19308C22FC82ea620Fa0B3E94948d20f27B96"], "tokens": ["0x1DA24f6Bb623b9d1aFEae3F3146659A2662D6d27", "0xbfb7b3Ff3D498a559b946B836d26F0E168f273D5"] },
    }
  },
  "alfaclub": {
    "methodology": "USDC held by FriendKey (bonding-curve reserves that pay sellers) and FriendPool (trading-fund USDC not yet bridged out). Excludes staked keys and funds already dispatched to Hyperliquid or Polymarket.",
    "base": {
      "tvl": { "owners": ["0xAF0Bf8593dC6CA973DF2132731B0F9B5F974FA9F", "0xa1bf9bb17C283CF17F01516f78f3127D2C84C79d"], "tokens": [ADDRESSES.base.USDC] },
    }
  },
  "alfaclub-v2": {
    "methodology": "USDG held by the AlfaClub V2 RoomKey contract on Robinhood Chain: bonding-curve reserves backing outstanding room keys, plus key-trading fees not yet claimed.",
    "start": "2026-09-27",
    "robinhood": {
      "tvl": { "owners": ["0x64Fb2678cCe04A352a405eAa024eE02935f0ACb9"], "tokens": [ADDRESSES.robinhood.USDG] },
    }
  },
  "usdr": {
    "methodology": "TVL is the $M balance held by the USDR extension contract on RISE Chain, which is the collateral backing every minted USDR.",
    "rise": {
      "tvl": { "owners": ["0x62b7f5A5Be488ea58f660C5aff465647213Bc6e9"], "tokens": ["0x866A2BF4E572CbcF37D5071A7a58503Bfb36be1b"] },
    }
  },
  "startale-usd": {
    "methodology": "TVL is the $M balance held by the USDSC (Startale USD) M0 extension contract on Soneium, which is the collateral backing every minted USDSC.",
    "start": "2025-11-19",
    "soneium": {
      "tvl": { "owners": ["0x3f99231dD03a9F0E7e3421c92B7b90fbe012985a"], "tokens": ["0x866A2BF4E572CbcF37D5071A7a58503Bfb36be1b"] },
    }
  },
  "startale-earn": {
    "methodology": "TVL is the USDSC held by the Startale Earn vault on Soneium.",
    "start": "2025-11-25",
    "doublecounted": true,
    "soneium": {
      "tvl": { "owners": ["0xfdeb7e9f59cad080d9158ff850ce79bcf6cdd5f0"], "tokens": ["0x3f99231dD03a9F0E7e3421c92B7b90fbe012985a"] },
    }
  },
  "veiledhood": {
    "methodology": "TVL is the sum of USDG and WETH balances held by VeiledHood's Veiledhood and VeilSwap vault contracts on Robinhood Chain, read directly on-chain. Per-user balances are tracked off-chain via a Merkle-committed ledger, but the vault's aggregate token balances are public and require no private state to compute.",
    "robinhood": {
      "tvl": { "owners": ["0x8Ae2D8A767c3d59219556b83d4e8385514b6d72B", "0xa4B90fb94B2bBdf1D66A8191E883D0F57BbC6D0b"], "tokens": [ADDRESSES.robinhood.USDG, ADDRESSES.robinhood.WETH] },
    }
  },
  "urm": {
    "methodology": "TVL is the collateral users have deposited into URM CDP positions (RAGE, HESTIA, Ultraround), held in the per-collateral adapter contracts. URM itself is excluded. Protocol-owned reserves in the Fortress are tracked as treasury.",
    "base": {
      "tvl": { "tokensAndOwners": [["0xc0df50143EA93AeC63e38A6ED4E92B378079eA15", "0x099072418d0100ff2ced5598f97d42b96f8ea7fe"], ["0xBC7755a153E852CF76cCCDdb4C2e7c368f6259D8", "0xce76cb3239fcb25fd4814c8a4abc563b4ac74c1e"], ["0x5baBfc2F240bc5De90Eb7e19D789412dB1dEc402", "0x0db24c8674cda319e18a5e81fc960b0a2a30a3b1"]] },
    }
  },
  "termix": {
    "methodology": "TVL is USDC and USDT held across the escrow (funded jobs not yet settled), staking (provider stakes) and campaign-vault contracts on BSC and Base.",
    "start": "2026-07-02",
    "bsc": {
      "tvl": { "owners": ["0x6A52ba4C84b348FaEAe13dDC7A97b4F6af23913C", "0xCE02f987D8b8AF694E13C8a843Db9c77caBF544c", "0x0Bd066f5113e6B8336b06F8Aa3EF90D37F7e65FC", "0x1DcafFB7275fa2650d480a4F939A0C0D5874750B", "0x5BaE7834B32a4b357F65dd20248068993466D294", "0x16261F2BCbE8Ee47065C5ecB4be32c1571289809"], "tokens": [ADDRESSES.bsc.USDC, ADDRESSES.bsc.USDT] }
    },
    "base": {
      "tvl": { "owners": ["0xc3d963E0856A2c2d6F75C83C1355f680fd8F9f10", "0xFf3f7038c4919A420B30D7B3533cb386D5898189", "0x8320448539DcafdE9C26B4F538504BB180DE55B3", "0xeEf5672208EcE3Ba6B32f1FEC3c3802A6D2DBA8a", "0x97d14D248d956148a34E4fe636CDdBa8BB80E551", "0x911d5c2a20dDA9bE9daE53fE3AD9183e5b583D7f"], "tokens": [ADDRESSES.base.USDC, ADDRESSES.base.USDT] }
    }
  },
  "openstock": {
    "methodology": "Sums the settlement-stablecoin (USDT0) balance held directly by each OpenStock pre-IPO vault contract on Mantle.",
    "mantle": {
      "tvl": { "owners": ["0x41D4C067b82DA8357Dfc38e3f24F6033368aF4bb"], "tokens": [ADDRESSES.xlayer.USDT0]}
    }
  },
  "jetbit": {
    "methodology": "USDT locked in the Jetbit Vault (trader collateral), Pool (LP capital) and Reserve (insured slice of LP deposits) on BNB Smart Chain.",
    "start": "2026-04-30",
    "bsc": {
      "tvl": { "owners": ["0x991e3e0A16D729a0872CA7A3B58EF31A19A64C7E", "0x075A553CC4E1F3EE70B21E1472E1c85c73d53B2C", "0x0bE292625D6d3b073BeBC40bd6F234095a2bb548"], "tokens": [ADDRESSES.bsc.USDT] },
    }
  },
  "true-dex": {
    "methodology": 'USDC deposited as perpetuals trading collateral, read from the verifier custody token account on Solana.',
    "solana": {
      "tvl": { "tokenAccounts": ["A5GTSUyjFSfsQWwRESSa1UtxciFY6g6guBvM12Tee1ag"], "tokens": [ADDRESSES.solana.USDC]}
    }
  },
  "vortexo": {
    "methodology": "TVL is the native token (ETH/BNB) held by the VortexoFunZK privacy pool contract on each chain, i.e. deposits that have not yet been withdrawn.",
    "start": "2026-09-06",
    "ethereum": {
      "tvl": { "owners": ["0xcf75982da77A13d85919A00aEf290343cada5111"], "tokens": [ADDRESSES.null] }
    },
    "bsc": {
      "tvl": { "owners": ["0x871F2479cFFddD0210bD2d7AcC21b44D6f9e4ca6"], "tokens": [ADDRESSES.null] }
    },
    "arbitrum": {
      "tvl": { "owners": ["0x833Be2DC319b80365eB53C19932ad2f347c39cD9"], "tokens": [ADDRESSES.null] }
    },
    "base": {
      "tvl": { "owners": ["0x833Be2DC319b80365eB53C19932ad2f347c39cD9"], "tokens": [ADDRESSES.null] }
    }
  },
  "lotoworld": {
    "methodology": "TVL is the USDT balance held in the Lotoworld lottery contract, representing the current prize pool awaiting the next draw.",
    "start": "2026-09-08",
    "arbitrum": {
      "tvl": { "owners": ["0xdefcC8E8dB82D1D722045f704f8af29F94207439"], "tokens": [ADDRESSES.arbitrum.USDT] }
    }
  },
  "ref-market": {
    "methodology": "USDC held by the ref_market ReferralEscrow contracts on Base: rewards, protocol fees and dispute stakes escrowed for open offers and claims in flight, plus settled balances not yet withdrawn.",
    "base": {
      "tvl": { "owners": ["0xa9f96c74230810205023c3E3AFEe33d3151e5Ee8", "0xA4bFddBc6Bb8F589a92A4d4595c6902e95eb9a38", "0xe9339BecfB1F6F4d0A031e7132fCf745CEb6611A"], "tokens": [ADDRESSES.base.USDC] }
    }
  },
  "hot-take": {
    "methodology": "TVL is the USDC held by the Hot Take betting contract on Base: user protocol balances plus stakes locked in active bets.",
    "start": "2026-06-29",
    "base": {
      "tvl": { "owners": ["0x64Be8f389E202a77b446C7E86B564F4122Cb5a66"], "tokens": [ADDRESSES.base.USDC]}
    }
  },
  "solon-leverage": {
    "methodology": "Counts leverage lending-pool underlying reserves, idle USDG/WETH and the underlying principal of Uniswap V3 LP positions held by Solon vaults on Robinhood Chain; the Morpho-curated solUSDG lending vault is tracked separately via the curators registry and is not counted again.",
    "robinhood": {
      tokensAndOwners: [
        [ADDRESSES.robinhood.USDG, '0x59286206faCD48E002a4e0EaC106998567071Ef3'], // eUSDG
        [ADDRESSES.robinhood.WETH, '0x2e3409b1d8068eB330437d89048b3d96D6379dac'], // eWETH
      ],
      tokens: [ADDRESSES.robinhood.USDG, ADDRESSES.robinhood.WETH],
      owners: [
        '0x9Db7aDa64D1E8b856E15D916d886797501F28ce0', // UniV3DualVault
        '0x9e100d524DFEa1Aa76286A7F00682e72F79aC3aE', // UniV3LeverageVault
        '0xfd7Ab6A724f28cE958Ee29E7A9DfAE7b9efC6B91', // SolonRangeVault
      ],
      resolveUniV3: true,
      uniV3WhitelistedTokens: [ADDRESSES.robinhood.USDG, ADDRESSES.robinhood.WETH],
      uniV3ExtraConfig: { nftAddress: '0x73991a25C818Bf1f1128dEAaB1492D45638DE0D3' },
    }
  },
  "ark-launch": {
    "doublecounted": true, // gen2 positions sit in official Uniswap V3 pools, already counted as dex tvl
    "methodology": 'Each launch on ARK seeds a Uniswap V3 USDC pool whose LP position is locked in the FeeLocker contract with no withdrawal function. TVL is the USDC in the positions held by the gen1 and gen2 FeeLockers. The launched tokens themselves are not counted.',
    "start": '2026-09-16',
    "arc": {
      uniV3nftsAndOwners: [
        ['0xF14cCC0f35ACA278B57722C2BAF48aCc0221c432', '0x4f260E5E9B475c36eE296E23b1818692408D9F4b'], // gen1 position manager, gen1 FeeLocker
        ['0x39654A85A4C05127f5Fd6ED22CAeC077A0fB1377', '0x4982E02eF7a31a7a0cdD3a9935f3c856EffA5190'], // gen2 position manager, gen2 FeeLocker
      ],
      uniV3WhitelistedTokens: [ADDRESSES.arc.USDC],
    }
  },
  "arclotls": {
    "methodology": "Unpaid rent rewards held as USDC in the RentVault. Includes rewards not immediately claimable. These are NFT-holder rewards rather than refundable deposits. Excludes buyback funds, spent USDC, treasury and genesis reserves, liquidity pools, LOTL and NFT valuations.",
    "start": "2026-09-17",
    "arc": {
      "owner": "0x18B156cc2aB7cF8173Ee837AcFe41D8A9943Aa2e",
      "tokens": [
        ADDRESSES.arc.USDC
      ]
    }
  },
  "pare": {
    "methodology": "Stock Tokens deposited in PARE StripVaults on Robinhood Chain, and yield-bearing dollars (sUSDx) deposited in PARE YieldVaults on Ethereum. Each vault holds what backs one series of principal (pToken) and yield (yToken) tokens until maturity.",
    "start": "2026-09-02",
    "ethereum": {
      "tokensAndOwners": [
        // YieldVaults hold the share they split (sUSDx, Staked USDx). The PT/sUSDx pools are Uniswap v4 and count under Uniswap.
        ["0xEB892628D1E58BC475A6dCB7F5dBC4F591632AA4", "0xFB0c70eaDdc3717A9c95E3D6c5B791244437a25c"], // pUSDx-MAR27, audited build, 2026-10-10
      ],
    },
    "robinhood": {
      "tokensAndOwners": [
        // audited build, 2026-09-18, maturity 2027-12-31
        [ADDRESSES.robinhood.AAPL, "0x131179E65Ab5C0538f5191920233Fd9Dc31930d1"], // AAPL-DEC27
        ["0x117cc2133c37B721F49dE2A7a74833232B3B4C0C", "0xa0f77015E46e45c1A12B73466A08711a28Dac1A7"], // SPY-DEC27
        ["0xD5f3879160bc7c32ebb4dC785F8a4F505888de68", "0xAb8e536C9E7c76C1045EDEb6096e9B37B26B4372"], // QQQ-DEC27
        ["0x7066A64c24e4206CD62E83bf198c1E7EB361F51e", "0x1aC9599B91973A3d5d75F7594a47382223FEC0F5"], // PFE-DEC27
        ["0x92FD66527192E3e61d4DDd13322Aa222DE86F9B5", "0x1d44BB0E2D09C35Cc116270E45F8782E7B51fF52"], // SGOV-DEC27
        // launch build, 2026-09-02..04, still redeemable
        [ADDRESSES.robinhood.AAPL, "0x4C3B4CDd55b2E9e60eefcD93234A77D4AD53e365"], // AAPL-MAR27
        ["0x117cc2133c37B721F49dE2A7a74833232B3B4C0C", "0x38EAE2c04F65861cD17914100125826de2b735c7"], // SPY-MAR27
        ["0xD5f3879160bc7c32ebb4dC785F8a4F505888de68", "0x16daFbB03C4EF20967043185255532A8cadf79Ba"], // QQQ-MAR27
        ["0x7066A64c24e4206CD62E83bf198c1E7EB361F51e", "0x0Fd9c2DCABf7780D051a519c654eb13Afec5a975"], // PFE-MAR28
        ["0xd63ABB2C13d7a8421a8017a712802053568e3C1D", "0x3a6A3621C42A68fcA176AB907AB25896484EcCD8"], // SCHD-MAR27
      ],
    }
  },
  "antseed": {
    "methodology": "TVL is the USDC deposited by buyers for inference payments plus the legacy USDC stake that remains locked by sellers during Antseed's staking migration. Staking is the ANTS locked in the Locked Antseed Stake contract. Protocol-owned funds are excluded.",
    "base": {
      "tvl": {
        "owners": [
          "0x0F7a3a8f4Da01637d1202bb5443fcF7F88F99fD2", // AntseedDeposits: buyer prepaid credits
          "0x3652E6B22919bd322A25723B94BB207602E5c8e6", // AntseedStaking: legacy seller stake
        ],
        "tokens": [
          ADDRESSES.base.USDC
        ]
      },
      "staking": {
        "owners": [
          "0x8Bf4d39AA13F3CB03F87D9500767fBc4D0940652", // Locked Antseed Stake
        ],
        "tokens": [
          "0xa87EE81b2C0Bc659307ca2D9ffdC38514DD85263", // ANTS
        ]
      }
    }
  },
  "charity-billionaire": {
    "methodology": "TVL is the CharityPrizeVault's aBasUSDC balance on Base — every USDC deposited by users, supplied to Aave v3 to earn interest. Deposits are never spent: only the interest is distributed each week (90% to one depositor drawn by Chainlink VRF, 5% to a rotating charity, 5% to operations), and depositors can withdraw their full principal at any time. Because the underlying position is supplied into Aave v3, this TVL is also counted by Aave and should be treated as double counted.",
    "start": "2026-06-24",
    "doublecounted": true,
    "base": {
      "owner": "0x3993bD557E0d4a1E5A8Ec09a005E7Eee3E032f70",
      "tokens": [
        "0x4e65fE4DbA92790696d040ac24Aa414708F5c0AB"
      ]
    },
  },
  "arctide-launchpad": {
    "methodology": "TVL is the USDC raised on Arctide bonding curves that have not graduated yet, held by the launch factory as Arc's native USDC until the sale reaches its goal and the raise is moved into its Arctide pool.",
    "start": "2026-09-16",
    "arc": {
      "owner": "0xF7a20a20e18Fa7d4B6c68EE58dA16799382AbCe8", // ArctideLaunchFactory
      "tokens": [
        ADDRESSES.null
      ]
    },
  },
  "solon-stocks": {
    "methodology": "TVL is the Robinhood Chain stock tokens (NVDA, AAPL, TSLA) held by the Solon ReserveVault, which backs the .sol stock tokens minted on Arc 1:1. The .sol tokens on Arc are not counted.",
    "start": "2026-10-03",
    "robinhood": {
      "owner": "0x3504aA69ca9C5A5Bc3dA312a6c761e9633251cFc", // ReserveVault
      "tokens": [
        ADDRESSES.robinhood.NVDA, // NVDA
        ADDRESSES.robinhood.AAPL, // AAPL
        ADDRESSES.robinhood.TSLA, // TSLA
      ]
    },
  },
  "peddlequest": {
    "methodology": "Reward pools that quest creators have deposited into the PeddlesQuestEscrow contract and that have not yet been claimed by winners or swept after the claim deadline. Counts the escrow's balance of the chain's gas token and of every allow-listed reward token. On Arc the gas token is USDC, so only the native balance is read.",
    "start": "2026-10-02",
    "base": {
      "owner": "0x16267bE6D067b3d411bf779B5aD041f9eba4CadE", // PeddlesQuestEscrow
      "tokens": [ADDRESSES.null, ADDRESSES.base.USDC]
    },
    "bsc": {
      "owner": "0x16267bE6D067b3d411bf779B5aD041f9eba4CadE", // PeddlesQuestEscrow
      "tokens": [ADDRESSES.null, ADDRESSES.bsc.USDT, ADDRESSES.bsc.USDC]
    },
    "robinhood": {
      "owner": "0x16267bE6D067b3d411bf779B5aD041f9eba4CadE", // PeddlesQuestEscrow
      "tokens": [ADDRESSES.null]
    },
    "arc": {
      "owner": "0x16267bE6D067b3d411bf779B5aD041f9eba4CadE", // PeddlesQuestEscrow
      "tokens": [ADDRESSES.null]
    }
  },
  "zava": {
    "methodology": "TVL is the AVAX held by the zAVA Mine contract.",
    "avax": {
      "owner": "0xB9D7517bC53D0F0F5e6E7C0030979Dd67de85128", // Mine
      "tokens": [
        ADDRESSES.null
      ]
    },
  },
  "nlyra-desk": {
    "methodology": "TVL counts the ETH, WETH, USDG and USDe that users keep in the NLYRA Desk escrow contracts (grid, infinity, DCA, TWAP, martingale, ladder, copy-trading and sniper bots, the OTC desk and open Predict rounds). NLYRA held in the escrows is not counted. Staking counts the NLYRA held by Staking v1 and Real Yield Staking v2.",
    "robinhood": {
      "tvl": {
        "owners": [
          "0x9730274e9aB060eB2C9CC3417f85A323aeF7bB6C", // Ladder
          "0x056A87cB9974f78fa4185BCe2e14807cBE357F8F", // Martingale v2
          "0xad55Ab54B38F6eE5aB8408de627C0CE20aeF5Cef", // Martingale v1
          "0xC0A3cE7e18FeE382432a18F750756E296D44dD4b", // Spot Grid v1
          "0x994Cf0A4f0E876f52f3b76a2856D93924DA71511", // Spot Grid v3
          "0xF8ef52605FBcc968B24b7FdBD7e93c752A659D5f", // Spot Grid v4
          "0xdd13354cfE3E79a944d8F93476176F016f6311e4", // Spot Grid USDG
          "0x5B8555f254AbD8c4B2a25ca6595Cc4025308584c", // Infinity Grid v1
          "0x6C56f98FF2A3867B43aFf8Cad47EC2b6da81E1ab", // Infinity Grid v2
          "0x177a8837c0444e18677b618624C2a853573d2D7D", // Infinity Grid v3
          "0xBdC77e3D589D161489f7C986d8f654F30b88DDeb", // Infinity Grid v4
          "0x551C66EF613c283FC439AE21DFa9C54c6f6b19a3", // Infinity Grid USDG
          "0x07D52Ced2EA760187Fa83D5AA96A4B8174124a0d", // DCA v1
          "0x630d58f9B8Cb55D8e246268F52596AFc3471fc1d", // DCA v2
          "0xF8bE45D8da70745B9Df1CF17848dfcDD4b4C2309", // TWAP
          "0xE26dd0A09Cd7bA2F7d0a31e4B625E983B0B1B3D2", // Shadow (copy trading)
          "0x6B30B0946743eF8A2D323127c8CfaC9966b5C84c", // Sniper
          "0x9656513aC910a9839B51dB7c92a6914ABB4F52e8", // OTC Desk
          "0x688c265886776005eaF321c7121bF2D1b76676A1", // Predict
        ],
        "tokens": [ADDRESSES.null, ADDRESSES.robinhood.WETH, ADDRESSES.robinhood.USDG, ADDRESSES.robinhood.USDe]
      },
      "staking": { "__staking": [["0x5e63228add4390f77BbcDb364F6A7b42bA7Aa3ef", "0x5CB0Cb16cA019bcff4E494b32575848E4CdB5aF8"], "0xb9d3824149ad8ac984153ceec91d5a2405d1fb95"] }
    }
  },
  "baibai": {
    "methodology": "TVL is the WETH, cbBTC and USDC held by the BaibaiCustodian contract, which custodies the maker liquidity that BaiBai quotes and settles swaps against.",
    "start": "2026-09-05",
    "base": {
      "owner": "0xAaC48FEB93c5C97E0fb3c7C57E1633922A4ACDa3",
      "tokens": [ADDRESSES.base.WETH, ADDRESSES.base.cbBTC, ADDRESSES.base.USDC]
    }
  },
  "tacit": {
    "methodology": "TVL is the assets held by Tacit's contracts: the ETH, USDC, USDT, wstETH and SPX6900 wrapped into the ConfidentialPool on Ethereum, the ETH, wstETH and DAI held by the Tacit V2 pool on Ethereum, the ETH shielded in the TacitEvmPool on Ethereum, Base and Robinhood Chain, and the wstETH escrowed in the CollateralEngine that backs Bitcoin locks. Balances are read from the contracts. Tacit's own token (TAC) held by the V2 pool is reported under staking and is not part of TVL.",
    "start": "2026-09-17",
    "ethereum": {
     "tvl": {
      "owners": [
        "0x000000000Ed1eabD231Be41d93b719056F7febFC",
        "0x000000c2A20657CE25f2Ba99737933D031AFBEE9",
        "0x000000003f608BDdF0ca45934003ffb9DbDF70DB",
        "0x000000000000001a8f86d612db457d7c0252a282"
      ],
      "tokens": [
        ADDRESSES.null,
        ADDRESSES.ethereum.WSTETH,
        ADDRESSES.ethereum.USDC,
        ADDRESSES.ethereum.USDT,
        ADDRESSES.ethereum.DAI,
        "0xE0f63A424a4439cBE457D80E4f4b51aD25b2c56C"
      ]
     },
     "staking": {
      "owner": "0x000000000000001a8f86d612db457d7c0252a282",
      "tokens": ["0xA1313eb9f3A445606D9583bcAc3ebeB56a858279"]
     }
    },
    "base": {
      "owner": "0x000000c2A20657CE25f2Ba99737933D031AFBEE9",
      "tokens": [
        ADDRESSES.null
      ]
    },
    "robinhood": {
      "owner": "0x000000c2A20657CE25f2Ba99737933D031AFBEE9",
      "tokens": [
        ADDRESSES.null
      ]
    },
  },
  "wager-predict": {
    "methodology": "USDW held by the Wager Predict market contracts on BSC: trader collateral in SpotEngine, LP deposits in the Vault and resolution bonds in the ResolutionModule.",
    "start": "2026-10-05",
    "bsc": {
      "tvl": { "owners": ["0x76b91e83f2A12dc52E33f856eeA300E5B3A62c0c", "0x88d163d40D6BFe0Ad2b17f4a90A03053fEbf3014", "0xdfc40D309C0D8f4Cc42863991C8e606eD330e1E8"], "tokens": ["0xe5eBE2AE0a036C955bfF58291826C50F7d670D43"] },
    }
  },
  "infer": {
    "methodology": "TVL is the sIMD (staked IMD) collateral locked in the imdUSD CDP vault by borrowers. Minted imdUSD and the Treasury's holdings are not counted.",
    "start": "2026-10-11",
    "ethereum": {
      "owner": "0x0b69F8DA8D8cE521d74Ea69a7A3475B77302EF82",
      "tokens": ["0x9Efa934D9fAd4AE28c998a40195646b965a97247"]
    },
  },
  "lincoln-protocol": {
    "methodology": "Each Lincoln privacy pool is an immutable contract holding a single asset (ETH, USDG/USDe, a Robinhood tokenized stock, or the protocol tokens LINCOLN/SPCX). TVL is the on-chain balance of every pool. Route adapters and relays hold no user funds between transactions, so they are not counted.",
    "start": "2026-10-17",
    "robinhood": {
      "ownerTokens": [
        [[ADDRESSES.null], "0xF9c767CAb9B9A7dE8Dd959967269787880267ab2"], // ETH
        [[ADDRESSES.robinhood.USDG], "0x5Cd4c081eb747406DAb66e22004324600f1928C9"], // USDG
        [[ADDRESSES.robinhood.NVDA], "0x4C8BAEb78b032EA3610E0F5D4C8B5Bb4fF5995f7"], // NVDA
        [["0x117cc2133c37B721F49dE2A7a74833232B3B4C0C"], "0x8a29Db84A20B0A3CA528FAE0F69F50FfD39c6C39"], // SPY
        [[ADDRESSES.robinhood.META], "0xA2078e02A631ae9218DBAa84987a24741bD24d10"], // META
        [[ADDRESSES.robinhood.TSLA], "0xE8c619705B7452c2281cA8fA675a355846D34BFE"], // TSLA
        [[ADDRESSES.robinhood.GOOGL], "0x31Bd720527D9875b444c0946c5795351a56d9d8B"], // GOOGL
        [["0xD5f3879160bc7c32ebb4dC785F8a4F505888de68"], "0xd4375275F5FA231e238c9FF1237A8e8666Be6B62"], // QQQ
        [[ADDRESSES.robinhood.MSTR], "0x207Dc4DD4E40Ab280dF9eC10CD5Edf04685e9d88"], // MSTR
        [[ADDRESSES.robinhood.AAPL], "0xC2991be873dD0EC1D93a0911dC1068bcCcf4D3B4"], // AAPL
        [[ADDRESSES.robinhood.CASHCAT], "0xe6711cbb2E44A0Ce72d301cC27EfBC244cBD75fb"], // CASHCAT
        [[ADDRESSES.robinhood.PONS], "0x757335BD24807EAc290521Ee6b3Ab2CB86fd9F18"], // PONS
        [[ADDRESSES.robinhood.SPCX], "0xd5Fc86f3251cE49F0Bd7B94b28B0334f21F6E42b"], // SPCX
        [[ADDRESSES.avax.USDe], "0x4AC6D3EB4379Bd82f1dcD5C8A61c6b8F15b7812C"], // USDE
      ]
    },
  },
  "otherwise": {
    "methodology": "TVL is the balance of each market collateral token held by OTHERWISE's ConditionalTokens contract on Base, which escrows one unit of collateral for every outstanding YES + NO pair until the market is merged or redeemed. The order-book exchange contracts hold nothing between calls.",
    "start": "2026-10-01",
    "base": {
      "owner": "0x80129e9b934b31809215FAE505004aAD500b9538",
      "tokens": [
        "0x31C2C14134e6E3B7ef9478297F199331133Fc2d8", // wtSPYM
        "0xFF05E1bD696900dc6A52CA35Ca61Bb1024eDa8e2", // wtMSTR
        "0x5cDa0E1CA4ce2af96315f7F8963C85399c172204", // wtCOIN
        "0x71C66449d2528E23514A9c197BFD55Ae9DB3B714", // wtTSM
        "0x19F89aaEf8a93f38A974beca9776f09aB844887F", // wtSPCX
      ]
    },
  },
  "biribi": {
    methodology: "TVL counts the USDC and DAI held by the Biribi bankroll vaults on Arbitrum, including locked wagers and reserves. BRB held in the BRB bankroll vault is reported as staking.",
    "arbitrum": {
      "tvl": { "tokensAndOwners": [
        [ADDRESSES.arbitrum.USDC_CIRCLE, "0x46206b1c1fc631fd6fcf2aa2503f9cb022da96ba"],
        [ADDRESSES.arbitrum.DAI, "0x137dd55e422b1881ad1566ce21e2e4f393bb37b2"],
      ] },
      "staking": { "tokensAndOwners": [["0x58871cf545f8f0df790443492a80edc414df4504", "0x5f9332b04b2590850c7681850ca445ddf7f64aa9"]] }, // BRB
    },
  },
  "bb84": {
    "methodology": "TVL is the USDC, EURC and ETH escrowed in the bb84 rollup's OptimismPortal on Ethereum, which locks the L1 side of every deposit until it is withdrawn from the L2.",
    "start": "2026-09-30",
    "ethereum": {
      "owner": "0x83226921d6afb31f706b7840bca12655396f136c",
      "tokens": [ADDRESSES.ethereum.USDC, "0x1aBaEA1f7C830bD89Acc67eC4af516284b1bC33c", ADDRESSES.null], // USDC, EURC, ETH
    },
  },

  "nova-markets": {
    "methodology": "TVL is the USDC deposited in the Conviction Pool, the nUSDC vault that takes the other side of every trade on Nova's markets, plus the USDC collateral of open trades held by Nova's trading contract on Arbitrum. Contracts: https://docs.nova.markets/contracts.md",
    "start": "2026-09-20",
    "arbitrum": {
      "tokensAndOwners": [
        [ADDRESSES.arbitrum.USDC_CIRCLE, "0x9cA80193712F372e2ff33A00127292884F6F8598"], // Conviction Pool (nUSDC vault)
        [ADDRESSES.arbitrum.USDC_CIRCLE, "0x1410FA3F87F6A6ea221E5D2aB608C23005eC34f3"], // trading contract (diamond)
      ]
    },
  },
   "veil-zk": {
    "methodology": "Tokens held in Veil's shielded-pool vaults: every SPL and Token-2022 vault is a token account owned by the program's vault_authority PDA. The protocol's own token, $VEIL, is excluded.",
    "solana": {
      "owner": "A8Qjyh2nWgEUkTQAAmghxE7u7nJ4xarQybDpTxWJdU4S", // vault_authority PDA of program FmsMbXrQXr1mARn45Cm52sdrwAWHDxqF8473t6woq9DP
      "blacklistedTokens": ["HgTGdc29D5bDMrDvsCLnorxz899VyDj7ZN7FPa6vpump"], // $VEIL
    },
  },
  "megawatt-markets": {
    "methodology": "USDC trader collateral deposited in the Megawatt Markets CollateralVault on Arbitrum.",
    "arbitrum": {
      "tvl": { "owner": "0xAfE63c71bA1D70992C9d7B01c0F1eD5c51941a8f", "tokens": [ADDRESSES.arbitrum.USDC_CIRCLE] },
    }
  },
  "ignite-dex": {
    // Live vault and asset list: https://api.ignite.trade/v1/escrow/config and https://api.ignite.trade/v1/solana/status
    "methodology": "TVL is the balance of the assets held in the Ignite custody vaults: the escrow vault contracts on Ethereum, Base and BNB Chain, and the Squads multisig vault on Solana. It includes trader deposits and the liquidity in Ignite pools, which is held in the same vaults.",
    "ethereum": {
      "owner": "0x01dDd01Ba9C32795a39cfDa71184958d47E0a08E",
      "tokens": [
        ADDRESSES.ethereum.USDC,
        ADDRESSES.ethereum.USDT,
        "0xbd79b7db6f70979df7f4124e161eb3586085d140", // LAX
        "0x2b591e99afe9f32eaa6214f7b7629768c40eeb39", // HEX
        "0xff74317e948695297acb79cb2de06111f5cc16b3", // ONE
      ]
    },
    "base": {
      "owner": "0x01dDd01Ba9C32795a39cfDa71184958d47E0a08E",
      "tokens": [
        ADDRESSES.base.USDC,
        ADDRESSES.base.USDT,
        "0xe7645444eb4e8e04d886c7038dd0152d331d3680", // LAX
      ]
    },
    "bsc": {
      "owner": "0x4368ED53e2F31F5B3540369466E5775fD0422eDE",
      "tokens": [
        ADDRESSES.bsc.USDC,
        ADDRESSES.bsc.USDT,
        "0x11125e44843170467a7955d29776d63760ea4b6e", // LAX
        "0xb2a1ca465cc250cdc16639e49be0d948e095febc", // JOT
        "0x528605856a9eb9567688b0e912ed6961522a74d4", // MUSA
        "0x36b2269fd151208a4bfc3dea503e0a6f2485fa78", // TUA
        "0x21d6d37411d86fafdc565260e81e7a585bc44119", // FGPT
        "0xaeb63742f2c7dd1538bbe2285b6789017a06b58b", // COLLE
        "0x2e156a3e09782a785345b7a33c46c71596ffd551", // IMAGE
      ]
    },
    "solana": {
      // Squads multisig EaPDGTPXFun7oLAv7ApwBUZfAHruxrAQTBTE9L7TDmT8, vault index 0: SOL plus SPL / Token-2022 deposits
      "owner": "6ShdjduDkwcBi9jEeYQFbAvsqUGgYrX2ASxjfHypEkYa",
      "solOwners": ["6ShdjduDkwcBi9jEeYQFbAvsqUGgYrX2ASxjfHypEkYa"]
    },
  },
  "ipusd": {
    "methodology": "ipUSD reserves (USDSC and USDC.e held by the IPUSDWrapper contract) plus the reserve assets backing sIPUSD, the yield-bearing version of ipUSD (PGIP+ held by the IP Vault contract). ipUSD held inside the IP Vault is excluded to avoid counting the same reserves twice.",
    "start": "2026-10-24",
    "soneium": {
      "tvl": {
        "tokensAndOwners": [
          ["0x3f99231dD03a9F0E7e3421c92B7b90fbe012985a", "0xef63d926A0d15e6e7d96d767665f9312Cb7993C4"],
          ["0xbA9986D2381edf1DA03B0B9c1f8b00dc4AacC369", "0xef63d926A0d15e6e7d96d767665f9312Cb7993C4"],
          ["0x0D90a6eE85d5668734bb3A515147f53EBDfE866c", "0x2Ba3FC5BDbBE7BE2630fB71e759739625246bCd9"]
        ]
      }
    }
  },
  "h10x": {
    "timetravel": false,
    "methodology": "TVL is the basket of Hedera tokens held by the H10X vault (0.0.10907483), which backs every H10X token 1:1: issuing H10X requires depositing the proportional basket and redeeming returns it. Balances are read from the Hedera mirror node. H10X liquidity in SaucerSwap pools is not counted (it is part of SaucerSwap TVL), and H10X held by the vault as unclaimed fees is not counted either (it is backed by the same basket).",
    "hedera": {
      // H10X vault; basket changes only by governance (addComponent), update this list when it does
      "owners": ["0.0.10907483"],
      "tokens": [
        "0.0.1456986",  // WHBAR
        "0.0.10082597", // WBTC (LayerZero)
        "0.0.1460200",  // xSAUCE
        "0.0.9770617",  // WETH (LayerZero)
        "0.0.3716059",  // DOVU
        "0.0.4794920",  // PACK
        "0.0.834116",   // HBARX
        "0.0.7893707",  // GIB
      ]
    }
  },
  "lachesis": {
    methodology: 'Counts native HYPE held by the Lachesis Lucky Six contract. Fees transferred to the fee recipient and funds held outside the contract are not counted.',
    elysium: { owners: ["0xAB08C0e71d21e61A13Af50b7ddf9d29971CAF6f3"], tokens: [ADDRESSES.null]}
  },
  "ailgns-otc": {
    methodology: "TVL is the sum of ERC-20 balances actually held in ailgns.dev's own OTC escrow contracts: AiLGNS, LGNS and gLGNS markets on Anubis, the LGNS market on Polygon, and DAI balances held in those same escrow contracts. Lending, NFT escrow, LP escrow, external DEX or protocol pools, wallets and token supply outside the escrow contracts are excluded. No token substitutions are used.",
    anubi: {
      tokens: ["0x4D1D808a081FdAc440703b3765FC61f8028C06B8", "0xf140a92c156e76f5a1d3d6f96284b250330f8f4c", ADDRESSES.anubi.DAI, "0x256EdB652db43E721EC6A12B6b51b6967D3bb8cB"],
      owners: ["0x4e730be6d46be71223ded5a32dc45799f6d4bc15", "0xb6a7a3be9a17ad241665ab9bddbd9a573d488818", "0x2b0ab121d60f823fffc4cef75af26055df388e2b"]
    },
    polygon: {
      tokens: ["0xeB51D9A39AD5EEF215dC0Bf39a8821ff804A0F01", "0x8f3Cf7ad23Cd3CaDbD9735AFf958023239c6A063"],
      owners: ["0x4060f38d3e837843b69014d9f85ecfb3e29fa2db"]
    }
  },
  "strictlysave": {
    methodology:  'TVL is the ETH, USDC, and DAI balance of the StrictlySave TimeLockVault on Base. Tokens stay in the vault until each named savings vault unlocks.',
    base: { owners: ["0x5754DD4F358fD70dfD59F2522e924CaA09F62488"], tokens: [ADDRESSES.null, ADDRESSES.base.USDC, ADDRESSES.base.DAI]}
  }
}
