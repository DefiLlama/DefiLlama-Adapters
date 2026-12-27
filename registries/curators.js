const { getCuratorExport } = require('../projects/helper/curators')

// Adapters whose only export is getCuratorExport(config) (optionally with extra
// top-level metadata). Each entry holds the raw config object passed to getCuratorExport,
// plus any extra top-level keys under _meta.
const configs = {
  "supro-finance": {
    config: {
      methodology: 'Counts USDT-denominated net assets of the supUSDT vault once via totalAssets(). Includes manager-valued offchain holdings and maritime receivables, not just USDT reserves. Also counted by Lagoon.',
      start: 1791470008, // BSC deployment, block 126460638
      blockchains: {
        bsc: {
          erc4626: ['0x2795f40bf9a20575125a8f42daa6461b4c0e5615'],
        },
      },
    },
  },
  "kamui": {
    config: {
      methodology: 'Counts the assets (totalAssets) held by the Kamui Stable, Balanced, Boosted, kGear and Pro (kPRO) vaults, ERC-4626 (ERC-7540) vaults on Lagoon infrastructure curated by Kamui. kGear is counted net of its Gearbox debt. Also counted under Lagoon.',
      start: '2026-08-27', // vaults redeployed through the Lagoon OptinProxyFactory
      blockchains: {
        ethereum: {
          erc4626: [
            '0xcDA323c2DF692d989B24BA51D0aCCa924cf9a344', // Lagoon: Kamui Stable Vault (USDst)
            '0xA5AE405242f42C47996a0C6857ff10a77F9bdeE6', // Lagoon: Kamui Balanced Vault (USDbl)
            '0x9E0DB8F43bb91e2148B0Db920E21370525CF3Aab', // Lagoon: Kamui Boosted Vault (USDbt)
            '0xe9Fc51dF9168361c9cF00383C644Ae9dcF2aD6b0', // Lagoon: Kamui kGear (leveraged, Gearbox)
            '0x02BDd2C4fa030b97062C663f1b7EADdd7e6f3d36', // Lagoon: Kamui Pro Vault (kPRO)
          ],
        },
      }
    },
  },
  "9summits": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by 9Summits.',
      blockchains: {
        ethereum: {
          morphoVaultOwners: [
            '0x23E6aecB76675462Ad8f2B31eC7C492060c2fAEF',
          ],
          morpho: [
            '0xb5e4576C2FAA16b0cC59D1A2f3366164844Ef9E0', // co-curator with tulip-capital
            '0x1E2aAaDcF528b9cC08F43d4fd7db488cE89F5741', // co-curator with tulip-capital
            '0x0bB2751a90fFF62e844b1521637DeD28F3f5046A', // co-curator with tulip-capital
            '0xC30C60DE46dEc551B96326cBD05592C9245773ef', // Morpho V2: 9Summits Piku Ecosystem USDC
          ],
          erc4626: [
            '0x03D1eC0D01b659b89a87eAbb56e4AF5Cb6e14BFc', // Lagoon: 9Summits Flagship USDC
            '0x07ed467acD4ffd13023046968b0859781cb90D9B', // Lagoon: 9Summits Flagship ETH
            '0xD0C4C9386F7509c44987F43136BE7d4349Ccddc9', // Lagoon: 9Summits Flagship EURC
            '0x7f35dEa44a192764aa50d50e5f0eCE1d5a8b0e45', // Lagoon: Flint USD
            '0xB09F761Cb13baCa8eC087Ac476647361b6314F98', // Lagoon: Flagship cbBTC, co-curated with Tulipa Capital
            '0x5f9EfcC03b95609346798596494cF9dbaF176312', // Lagoon: Flint EUR
            '0xD2386D8413C2eC4A761901dA14C74A98eBe5054B', // Lagoon: Flint USD (v2)
            '0x4Ef75e307f7EDbf0462C679192C1FF7E911c389a', // Lagoon: f(x) Protocol - Leveraged ecosystem vault
          ],
          turtleclub: [
            '0xa853d8f5f253468495c5a92d54a3fe6cca2aa26b',
            '0x7388d4b5c4cfc96c9105de913717ba7519178129',
            '0xDe7CFf032D453Ce6B0a796043E75d380Df258812',
            '0xAF87B90E8a3035905697E07Bb813d2d59D2b0951',
          ],
        },
        base: {
          morphoVaultOwners: [
            '0x23E6aecB76675462Ad8f2B31eC7C492060c2fAEF',
          ],
          erc4626: [
            '0x370f89DdD85cA2aFcd2c891e67D10289D9d8D2D1', // Lagoon: Venice AI - Liquid wrapped sVVV
          ],
        },
        unichain: {
          morphoVaultOwners: [
            '0x59e608E4842162480591032f3c8b0aE55C98d104',
          ],
        },
        avax: {
          erc4626: [
            '0x3048925B3EA5A8C12eeCCcb8810F5F7544dB54af', // Lagoon: Turtle Avalanche USDC
            '0x4aF3aBE954259fb70b97C57EBD7Ac1eb822028Ef', // Euler Earn: 9Summits USDC
          ],
        },
      }
    },
  },
  "bitwise": {
    config: {
      methodology: 'Counts all assets deposited in Morpho vaults curated by Bitwise.',
      blockchains: {
        ethereum: {
          morphoVaultOwners: [
            '0x3585f2427b5D2746472A49406321b71799402a7d',
          ],
        },
        base: {
          morphoVaultOwners: [
            '0x510F3b6621D9eA392d4F7632d02aBCf8ba92Bd6F',
          ],
        },
        arc: {
          morpho: [
            '0x7610094B846657dCF166D59e42973db52c7015F9', // Bitwise Premium RWA USDC (Morpho V2); curator "Bitwise" per api.morpho.org
          ],
        },
      }
    },
  },
  "sharpbyte-capital": {
    config: {
      methodology: 'Count assets in Morpho V1 and V2 vaults created by SharpByte\'s verified initial deployment owner, plus the SharpByte curated Upshift RWA and Nerona Dollar vaults.',
      start: '2026-07-03',
      blockchains: {
        ethereum: {
          morphoVaultOwners: [
            '0x07A1eC352EF67BB5b8b75A7fF9540b27f9a53d71',
          ],
          upshiftV2: ['0x5776B576474ad2513E550190C5855613859F3A26'], // RWA Ecosystem
        },
        fluent: {
          upshiftV2: ['0xeaB765200189909c806FD6e20eBb4E57D6703C82'], // Nerona Dollar Yield Strategy
        },
        monad: {
          morphoVaultOwners: [
            '0x07A1eC352EF67BB5b8b75A7fF9540b27f9a53d71',
          ],
        }
      }
    },
  }, 
  "Greenhouse-Finance": {
    config: {
      methodology: 'Count all assets deposited in Greenhouse curated vaults.',
      blockchains: {
        arbitrum: {
          siloVaultOwners: [
            '0x1B35727072435BB97FBe8cC378eb6973c98FaAb3',
          ],
        },
        sonic: {
          siloVaultOwners: [
            '0x1B35727072435BB97FBe8cC378eb6973c98FaAb3',
          ],
        },
      }
    },
  },
  "alphaping": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by Alphaping.',
      blockchains: {
        ethereum: {
          morphoVaultOwners: [
            '0xEB4Af6fA3AFA08B10d593EC8fF87efB03BC04645',
          ],
        },
        hyperliquid: {
          morphoVaultOwners: [
            '0x36bb55C8f2fb92317767254bF8eDCef0E2Fe61e1', // Alpha USDT Prime V2
          ],
        },
      }
    },
  },
  "alterscope": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by Alterscope.',
      blockchains: {
        ethereum: {
          eulerVaultOwners: [
            '0x0d8249DD621fB1c386A7A7A949504035Dd3436A3',
          ],
        },
        base: {
          eulerVaultOwners: [
            '0xf3ED34523E35279a1deB2960c0aC46Be8E23a2f4'
          ]
        },
        starknet: {
          vesu: [
            '0x7bafdbd2939cc3f3526c587cb0092c0d9a93b07b9ced517873f7f6bf6c65563',
            '0x27f2bb7fb0e232befc5aa865ee27ef82839d5fad3e6ec1de598d0fab438cb56',
            '0x5c678347b60b99b72f245399ba27900b5fc126af11f6637c04a193d508dda26',
            '0x2906e07881acceff9e4ae4d9dacbcd4239217e5114001844529176e1f0982ec',
          ],
        },
      }
    },
    _meta: {
      timetravel: false,
      hallmarks: [
        ['2025-06-01', "Start tracking vaults on starknet"],
      ],
    },
  },
  "anthias": {
    config: {
      methodology: 'Count all assets deposited in all vaults curated by Anthias Labs.',
      start: '2025-05-27', // https://snapshot.box/#/s:moonwell-governance.eth/proposal/0x38bba3ecc2c5421f7660e124a8d874c70485aec16b2097520cf8fd217efca86d
      blockchains: {
        base: {
          morpho: [
            '0xa0E430870c4604CcfC7B38Ca7845B1FF653D0ff1',
            '0xc1256Ae5FF1cf2719D4937adb3bbCCab2E00A2Ca',
            '0x543257eF2161176D7C8cD90BA65C2d4CaEF5a796',
            '0xf24608E0CCb972b0b0f4A6446a0BBf58c701a026',
            '0xdbA76Bc542bb07538e046B40F2e8a215B409F7A8',
            '0x89BeDBB1C4837444Da215A377275Ff96A84D6f53',
            '0xbB2F06CeAE42CBcF5559Ed0713538c8892D977c9',
            '0x5083b1387Ec3d4Ee6467B83890D98f1AF93F7c48',
            '0x48a90E85be5C56b0A669985A12ee7C449fC79965',
          ],
        },
      }
    },
  },
  "apostro": {
    config: {
      methodology: 'Count all assets are depoisted in all vaults curated by Apostro.',
      blockchains: {
        ethereum: {
          morphoVaultOwners: [
            '0x3B8DfE237895f737271371F339eEcbd66Face43e',
            '0xf726311F85D45a7fECfFbC94bD8508a0A39958c6',
          ],
          eulerVaultOwners: [
            '0x3B8DfE237895f737271371F339eEcbd66Face43e',
            '0xf726311F85D45a7fECfFbC94bD8508a0A39958c6',
          ],
        },
        base: {
          morphoVaultOwners: [
            '0x3B8DfE237895f737271371F339eEcbd66Face43e',
            '0xf726311F85D45a7fECfFbC94bD8508a0A39958c6',
          ],
          eulerVaultOwners: [
            '0x3B8DfE237895f737271371F339eEcbd66Face43e',
            '0xf726311F85D45a7fECfFbC94bD8508a0A39958c6',
          ],
        },
        bsc: {
          eulerVaultOwners: [
            '0x3B8DfE237895f737271371F339eEcbd66Face43e',
            '0xf726311F85D45a7fECfFbC94bD8508a0A39958c6',
          ],
        },
      }
    },
  },
  "architect": {
    config: {
      methodology: 'Counts all assets deposited in Morpho vaults created by Architect\'s verified initial deployment owner.',
      blockchains: {
        base: {
          morphoVaultOwners: [
            '0xC2f4848Adc95Adb16Cc79a3365814cB08439ee28',
          ],
        },
      }
    },
  },
  "armitage": {
    config: {
      methodology: 'Counts all assets that are deposited in all vaults curated by Armitage.',
      blockchains: {
        ethereum: {
          morpho: [
            '0x5dc53a23AdC9f2Bed98de6F59F7F309a7c71FF2B', // Wintermute USDC Prime
            '0xA2EAaD0D586cF9FD73bb2c09cF6A7E3e187D68cd', // Wintermute USDC Select
            '0x55C1B6e461a6334B567bAF0FEb5D728715446f05', // Pendle Ecosystem USDC
            '0xBf29043164660C60A2a72Cd15FFe2304e87B6838', // Wintermute USDT Prime
            '0x500aE64100D7DbDb640531085C2F5d40cDC8930D', // Wintermute USDT Select
            '0x3d5EcCb62974178236A768A7ef14D3ce468Fbe91', // Wintermute Confidential WBTC
            '0xcf609F8327E68b42AF54F9D529b9f65d68038435', // Pendle Ecosystem High Yield USDC
          ],
        },
        base: {
          morpho: [
            '0x7d2dcd67245eC2b2f214c962e14DeB32a6Ca27Fe', // Wintermute USDC Select (Morpho V2)
          ],
          erc4626: [
            '0x4855B2756910b7525d5b466292c394669eE74E7e', // Amazon SuperVault
            '0xC63374bf46d7a9654A96B14A3Dc363C92B26d5a3', // Meta SuperVault
            '0x7778192c7e2c22A27c63D63485699888148d5919', // Microsoft SuperVault
            '0x301a1CEB684d62833101B373Ab6c395349B24033', // Apple SuperVault
            '0x02b12a394f0A98b80E53d85F6831041932F1b621', // SpaceX SuperVault
            '0xaF0EdF09eC7f9357292F6bc6445a09Aa84a31FA7', // Tesla SuperVault
            '0x363600AC7173e8D91BcfEe68D711bb93E992c110', // Alphabet SuperVault
            '0xC441A2cc3a528B6312740448a70cC4D40F4d7BfC', // NVIDIA SuperVault
          ],
        },
      },
    },
  },
  "august-digital": {
    config: {
      methodology: 'Counts all assets deposited in Morpho vaults curated by August Digital.',
      blockchains: {
        ethereum: {
          morphoVaultOwners: [
            '0x2a155ed454Dc5861a755F9C6bc7334a23B80cdAF', // initial owner — August Digital
          ],
        },
        monad: {
          morphoVaultOwners: [
            '0x2a155ed454Dc5861a755F9C6bc7334a23B80cdAF', // initial owner — August Digital
          ],
        },
      },
    },
  },
  "avantgarde": {
    config: {
      methodology: 'Counts all assets deposited in all vaults curated by Avantgarde.',
      blockchains: {
        ethereum: {
          morphoVaultOwners: [
            '0xb263237E30fe9be53d6F401FCC50dF125D60F01a',
            '0xc714F33c2527BF61749C06eA0389EC957D8153D4',
          ],
        },
        base: {
          morphoVaultOwners: [
            '0x80C6c6438a438Ad3B3736a02B47793D6f854f2bF',
           ],
         },
      }
    },
  },
  "b-protocol": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by B protocol.',
      blockchains: {
        ethereum: {
          morphoVaultOwners: [
            '0xf7D44D5a28d5AF27a7F9c8fc6eFe0129e554d7c4',
            '0x2566f66f68ed438726AD904524FB306A03FdB80B',
            // '0x17e7bB9fe7983947FdCf02c1E3d8e6C92C21da54', // Anthias is now curator for Moonwell's Morpho vaults
          ],
        },
        base: {
          morphoVaultOwners: [
            // '0x17e7bB9fe7983947FdCf02c1E3d8e6C92C21da54', // Anthias is now curator for Moonwell's Morpho vaults: https://x.com/MoonwellDeFi/status/1928491680031969510
          ],
        },
      }
    },
  },
  "bizantine-labs": {
    config: {
      methodology: 'TVL is the sum of totalAssets() reported by the bizUSDT0 and bizFXRP Superform vaults curated by Bizantine Labs. ',
      blockchains: {
        flare: {
          erc4626: [
            '0xb7c1c8f7191c7d76b5c6650a6fb20f6f8027bf0d', // bizUSDT0
            '0x34f90dfa0f1b2f691ee3a3a87954f8d282193c16', // bizFXRP
          ],
        },
      },
    },
  },
  "blend": {
    config: {
      methodology: 'Count all assets are deposited in all vaults allocated by Blend Protocol.',
      blockchains: {
        btnx: {
          erc4626: [
            '0x9dF5A760820b0C8d6667eDDfc07641E0D0095616',
            '0xDF4C4A81e1b55F54E7f084e90b69817bA72821D6'
          ],
          nestedVaults: [
            '0xEBda86CB77E9e328d42bbba9B50E998d3534937D'
          ]
        },
        scroll: {
          erc4626: [
            '0xd39df22a3cd1C91B22d5E748Cc62b03eD3e8A8aD',
            '0xec5906675a92e4113a39d719c5c65a62a0995d59'
          ],
          nestedVaults: [
            '0x8a23d825467860edb4ACA0909f29D0a6A8e3a0a7',
          ]
        },
        arbitrum: {
          erc4626: [
            '0xa47c5203d22ae173788a9d9be0f2beecc97f4df9',
            '0xE3637cA4D1D6dD756dE0ecd527c40077029eCE6e',
            '0x75E9d4FEa6c408097eE4F3C63359D0dc617AcB4F',
            '0x567c1B5c2E58C66f84B80dff4C97b084B23B4E87',
            '0x9cE8A73296704d4689586347eF6e2087c2128F45'
          ],
        }
      },
      // deadFrom: 'xxx', // https://github.com/DefiLlama/DefiLlama-Adapters/pull/18409 - shifting focus to tradfi rails
    },
  },
  "capital-1212": {
    config: {
      methodology: 'Sum settled underlying assets in the 1212 Stable and Alpha funds on Lagoon.',
      blockchains: {
        ethereum: {
          erc4626: [
            '0xbb30c3b6046debcbe941281218d18dec8ecebeb5', // 1212.Stable
            '0xc35ce0c1acfc448d18ddacbf641b09f2a18e1958', // 1212.Alpha
          ],
        },
      },
    },
  },
  "cassa": {
    config: {
      methodology: 'Counts assets in the Cassa RWA Euler Earn vault, its Cassa-governed Euler markets and the Symbiotic Liquid Lane USDC vault on Ethereum, with overlapping deposits counted once. On Monad, values the Accountable USD Yen Carry & Divergence vault in USDC using convertToAssets(totalSupply()).',
      blockchains: {
        ethereum: {
          euler: [
            '0xBc79C4DA0452152D2C329ADE328C79705a964CEE', // Cassa RWA Euler Earn
            // Cassa RWA market group: https://github.com/euler-xyz/euler-labels/blob/master/1/products.json
            '0x7b3CAE4eACE26fF56Ac03cE6AD0e389f007375eA', // USPC collateral
            '0xe9BA91e5EfDDdA4eE1ce99d4C7a8938924d47E7C', // AUSD against USPC
            '0x9D341Dd568DA14F00f10CdEDa6c5cAFae916262b', // wSPYx collateral
            '0xD5b4cd50dd2a7dbC74347E572f730fE1eB286a67', // AUSD against wSPYx
            '0x61332fE07Ee0faa8a087ba00f43d581871441139', // wSTRCx collateral
            '0xdFa6451EAC51c913003bfeb52418F55376996A64', // AUSD against wSTRCx
            '0x6876374E4AC054bfCA389109570Ae15b4d25e279', // PT-reUSD-10DEC2026 collateral
            '0xD5b786E64eB320940eEfB1570Fa4C82EC54dBf72', // AUSD against PT-reUSD-10DEC2026
          ],
          erc4626: [
            '0xCed027AdBF0966447b25E16f943A10780D5D1c08', // Cassa Liquid Lane USDC
          ],
        },
        monad: {
          accountableVaults: [
            '0xb0c4de2B510FA6958331407c5eCaBfb369e94c41', // YENCassa
          ],
        },
      },
    },
  },
  "cian-curating": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by CIAN Protocol.',
      blockchains: {
        ethereum: {
          turtleclub_erc4626: [
            '0x0d1862e73a1430A5FD3245B47859c1BEcD6f3A1D',
            '0x2B11527e1fab84a5382D20efD198BF3d332f7E73',
            '0x65939777a9dC5A370707bb6b44b1ad0BC9e2D8a4',
            '0x34d16e4fB8757A88D986f9EfE2484F0badBF22C1',
            '0x0982eB22086183bF10acd2991A2dBeD1e3B9Ac2A',
            '0x76f31800eFdE39A5f98189447c7a514d974f4364',
            '0xd72c3a44b51C8D6631C004ecf3A318b9D2c58F80',
            '0x6945f516413cB2d7311297e8A39E7D004dEB5566',
          ],
        },
      }
    },
  },
  "clearstar": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by Clearstar.',
      blockchains: {
        base: {
          morphoVaultOwners: [
            '0x30988479C2E6a03E7fB65138b94762D41a733458',
            '0x829A13850b684A575C0580a83322890e19c5eFaa',
            '0x40DdCcAC38E4F6f2cB802c09F0a08f39d3dCb48F', // Morpho V2 Noon Ecosystem Vault: owner at creation
            '0xf9AC70A7D10F92e6Cc6d98837e0D9656C1eC459F', // Morpho V2 Solana and Tokenized Stocks vaults: owner at creation
          ],
          eulerVaultOwners: [
            '0xb3CF59A5f12cA319861376C5e63Eef4790a42B44',
            '0x6539519E69343535a2aF6583D9BAE3AD74c6A293',
          ],
          erc4626: [
            '0x1166250D1d6B5a1DBb73526257f6bb2Bbe235295', // yoUSD IPOR Fusion
            '0xfd843a3D9329C91CA22c5daA994BeA762541F954', // yoETH IPOR Fusion
            '0x17d0f109EE895bAD0b68AA104AA72bd0b003AD8E', // ETH Lending Optimizer IPOR Fusion
            '0x5900C3b72458F12967DC1bef35b92d271F5cDBc1', // cbETH Looper IPOR Fusion
            '0xD46a3C2D958d0a2cB098d48C48dC19FE3A710F37', // USDC Lending Optimizer IPOR Fusion
            '0xc2dEC6328d9EF1eF2ee85901f9C1a8db8DD1C9C1', // wETH Metavault on Spectra
          ],
        },
        ethereum: {
          morphoVaultOwners: [
            '0x30988479C2E6a03E7fB65138b94762D41a733458',
            '0x829A13850b684A575C0580a83322890e19c5eFaa',
          ],
          eulerVaultOwners: [
            '0x6539519E69343535a2aF6583D9BAE3AD74c6A293',
          ],
          erc4626: [
            '0xdd5eff0756db08bad0ff16b66f88f506e7318894', // YieldFi yPrism
            '0x87428d886F43068A44d7bDEeF106D3c42E1d6f23', // IPOR Fusion yoGOLD
            '0x32Cf8bd02A916c3cf1E4Ccb9c7A00D4a3f96BfDF', // Euler Earn: Clearstar Continuum USDC
          ],
          upshiftV2: [
            '0x18EE038C114a07f4B08b420fb1E4149a4F357249', // Upshift Wildcat USD
            '0xb2FdA773822E5a04c8A70348d66257DD5Cf442DB', // Upshift LiquityV2
          ],
        },
        polygon: {
          morphoVaultOwners: [
            '0x30988479C2E6a03E7fB65138b94762D41a733458',
          ],
        },
        unichain: {
          morphoVaultOwners: [
            '0x30988479C2E6a03E7fB65138b94762D41a733458',
          ],
        },
        katana: {
          morphoVaultOwners: [
            '0x30988479C2E6a03E7fB65138b94762D41a733458',
            '0x829A13850b684A575C0580a83322890e19c5eFaa', // Morpho V2 Core USDC
            '0x8c5FDDE03DFd6AC0D3d492321974f2Ff573DE1bd', // Morpho V2 Core USDT
          ],
          erc4626: [
            '0xc2dEC6328d9EF1eF2ee85901f9C1a8db8DD1C9C1', // vbUSDC Metavault on Spectra
          ],
        },
        monad: {
          morphoVaultOwners: [
            '0x829A13850b684A575C0580a83322890e19c5eFaa',
          ],
          eulerVaultOwners: [
            '0x6539519E69343535a2aF6583D9BAE3AD74c6A293',
          ],
        },
        arbitrum: {
          morphoVaultOwners: [
            '0x30988479C2E6a03E7fB65138b94762D41a733458',
            '0xf9AC70A7D10F92e6Cc6d98837e0D9656C1eC459F', // Morpho V2 Core USDG: owner at creation
          ],
        },
        arc: {
          morpho: [
            '0xd45C268Ef9850a00D51d7c05C0aF17fdAd309060', // Morpho V2 Clearstar Core USDC
          ],
        },
        hemi: {
          morphoVaultOwners: [
            '0x30988479C2E6a03E7fB65138b94762D41a733458'
          ],
        },
        hyperliquid: {
          eulerVaultOwners: [
            '0x6539519E69343535a2aF6583D9BAE3AD74c6A293' // HypurrFi / Euler HyperEVM vaults
          ],
        },
        starknet: {
          vesuV2: [
            '0x1bc5de51365ed7fbb11ebc81cef9fd66b70050ec10fd898f0c4698765bf5803' // Clearstar USDC Reactor
          ],
        },
        flare: {
          morpho: [
            '0xE8dd6A1e13244A27bDaa19CcBf33013647C675d1', // Core USDT0 Vault on Mystic
            '0x1aEadA3C251215f1294720B80FcB3D1D005F3585', // Core wFLR Vault on Mystic
            '0x53184aDaBF312b490BF1EbcFdC896FEfF6019a14', // Core FXRP Vault on Mystic
          ],
          upshiftV2: [
            '0x373D7d201C8134D4a2f7b5c63560da217e3dEA28', // Upshift FXRP
          ],
        },
      }
    },
    _meta: {
      timetravel: false, // starknet doesn't support historical queries
      hallmarks: [
        ['2026-02-10', "Start tracking Vesu V2 vaults on Starknet"],
      ],
    },
  },
  "coinmerce-capital": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by Coinmerce Capital.',
      blockchains: {
        hyperliquid: {
          upshiftV2: [
            '0xcfe06d2499aE635830D11859941e76354D5717CC', // co-curator with clearstar
          ],
        },
      }
    },
  },
  "cozy-v3": {
    config: {
      methodology: "Count all assets deposited in Euler vaults curated by Cozy.",
      blockchains: {
        ethereum: {
          eulerVaultOwners: ["0xd7E606CB833fEdB224CA2360477C7519898d187B"],
        },
      },
    },
  },
  "dacm": {
    config: {
      methodology: 'Count settled USDC NAV of the DACM LIT Strategy Lagoon vault.',
      blockchains: {
        arbitrum: {
          erc4626: ['0x018282d5b510f00dcacb8f4a81c3901d2fc9da51'],
        },
      },
    },
  },
  "damm-capital": {
    config: {
      methodology: 'Counts assets in DAMM Capital flagship funds and in the Morpho vault it curates. Internal DAMMethAlgo and DAMMbtcAlgo execution vehicles are excluded because their assets are already represented in the flagship funds.',
      blockchains: {
        ethereum: {
          erc4626: [
            '0x3c63f3ce75dc83735745cf4e86b63414d95ee355', // DAMMeth
            '0x7ededf832b5c9d8afa8f7365936100581a6db756', // DAMMbtc
          ],
        },
        arbitrum: {
          erc4626: [
            '0xe5d6eb448ac5a762c1ebe8cd1692b9cd08025176', // DAMMstable
          ],
          morpho: [
            '0x9Dd3F844747AB78d616BF76DB92756E17A064aDD', // ARGt Prime (Morpho V2); curator "DAMM Capital" per api.morpho.org
          ],
        },
      },
    },
  },
  "edge-capital": {
    config: {
      methodology: 'Counts all assets deposited in vaults curated by Edge-Capital.',
      blockchains: {
        tac: {
          eulerVaultOwners: [
            '0xB2b9a27a6160Bf9ffbD1a8d245f5de75541b1DDD',
            '0x1280e86Cd7787FfA55d37759C0342F8CD3c7594a',
          ],
        },
      }
    },
  },
  "feather": {
    config: {
      blockchains: {
        ethereum: {
          morpho: [
            '0x9f3BEbF1159323f78E5c97Cc30f10907B71fCf8C', // Feather USDC vault
          ],
        },
        sei: {
          morpho: [
            '0x015F10a56e97e02437D294815D8e079e1903E41C',
            '0x8E181221D5602D4Cf2b87f3A817C0Dac680A7223',
            '0x94E6A8714f36cd7220560638882Fc137AB5eb79c',
            '0x948FcC6b7f68f4830Cd69dB1481a9e1A142A4923',
            '0xbD183661d2E8ceFA31799fE3A4cc6f2127963dc5',
            '0x50715ae180FF0EA799dc8AB635C2D876e528bfe8',
          ],
        },
        celo: {
          morphoVaultOwners: [
            '0x81c76F62f7E05DEC75800150bA5A23f62e2f091F',
          ],
        },
        klaytn: {
          morphoVaultOwners: [
            '0x6Ba8f7039bC7d79c1959cB8E409Dff2ba05A133E',
          ],
        },
        megaeth: {
          morpho: [
            '0x85fCb4604f25e17Ae4e1EAc202adba4F999d7FF5', // Feather MegaETH vault
          ],
        },
        polygon: {
          morpho: [
            '0x902Af532d51D4983DBf9B8E29d1f01E430B24435', // Feather BRZ vault
            '0x922c843349e3Bd9e4C3572171DfCa5e08836151F', // Feather frxUSD vault
          ],
        },
      }
    },
    _meta: {
      methodology: 'Counts all assets that are deposited in all vaults curated by Feather.',
    },
  },
  "felix-vaults": {
    config: {
      methodology: 'Counts all assets deposited in Morpho V1 and V2 vaults created through the verified Felix deployment owners on HyperEVM.',
      blockchains: {
        hyperliquid: {
          morphoVaultOwners: [
            '0x2157f54f7a745c772e686AA691Fa590B49171eC9',
            '0xcc8f1bDE0d42017c0e52321e69325F9B26F7c2D6',
            '0xDd00059904ddF45e30b4131345957f76F26b8f6c',
          ],
        },
      },
    },
  },
  "fence": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by Fence.',
      blockchains: {
        ethereum: {
          morphoVaultOwners: [
            '0xF92971B4D9e6257CF562400ed81d2986F28a8c26',
          ],
        },
      }
    },
  },
  "flowdesk": {
    config: {
      methodology: 'Counts all assets deposited in Morpho vaults created by Flowdesk\'s verified initial deployment owner.',
      blockchains: {
        ethereum: {
          morphoVaultOwners: [
            '0x415ca88b148CD7a3bbAd61788A9b90F2a788EEc7',
          ],
        },
      }
    },
  },
  "galaxy": {
    config: {
      methodology: "TVL is calculated by summing the assets deposited in all Morpho and Kamino vaults curated by Galaxy on each supported chain.",
      blockchains: {
        ethereum: {
          morphoVaultOwners: ["0x42D510eDeb9257f8D920d5B9f5109D95cB22419d"],
          morpho: [
            '0xd95fE7adF5075fad9D6Bf853E0f9Fe53369E8D96', // Galaxy USDC Enhanced; deployed by a different initial owner
          ],
        },
        base: {
          morphoVaultOwners: ["0x42D510eDeb9257f8D920d5B9f5109D95cB22419d"],
        },
        arc: {
          morpho: [
            '0x8E357432CC12ff425c36432F312968aEb16112AF', // Galaxy USDC, $89.7M 2026-10-13; curator "Galaxy Curation" per Morpho UI; 100% one MarketV1 market
            '0x389abDf4355e0cF4f19298179991705a98f21c18', // Galaxy EURC (Morpho V2); curator "Galaxy Curation" per api.morpho.org
          ],
        },
        stable: {
          morpho: [
            '0x8c3250F028a2C8D29319eb3Ee3214b90462394ba', // StableEarn Prime PYUSD (Morpho V2); curator "Galaxy Curation" per api.morpho.org
          ],
        },
        robinhood: {
          morpho: [
            '0xd0dACE70434fF7567b108B5a8c2a36C150C830FE', // Galaxy USDG RH Stock Tokens (Morpho V2); curator "Galaxy Curation" per api.morpho.org
          ],
        },
        solana: {
          kaminoLendVaultAdmins: [
            'FBDoY5b8euhZXRrgrQLPsTtep5V2z6v7J9pF2GzB4yJT', // Galaxy USDT & Galaxy USDC Kamino Lend vaults
          ],
        },
      },
    },
  },
  "gami-labs": {
    config: {
      methodology:
        "Count all assets deposited in all vaults curated by Gami Labs",
      blockchains: {
        ethereum: {
          erc4626: [
            // Lagoon
            "0xdae854d0896ad2fee335689a3f7b4a95fd1a3e46", // Lagoon - Gami USDC
            "0x9ff1883ec71d6f6990cb50575cce8ee83f9b8fed", // Lagoon - Gami USDC High Yield (ghUSDC)
            "0x33e1339567c183fbadcb43f72d11c47229d468ab", // Lagoon - Gami Stake DAO USDC
            "0x57e6824a8b15b709cefb4ccef644ba1349057e77", // Lagoon - xBTCY (cbBTC)
            "0x2a676c2744421b4fae65ce86b47adacb620047d4", // Lagoon - Gami hemiBTC
            "0x2031eceec018549a2c729cacd6c0bfc4be2524ed", // Lagoon - Gami ETH (WETH)
            "0xfab0f56c28e3f874b15922b213e696f37b670916", // Lagoon - Coinshift USPC Prime
            "0x09252d2c4afca9b1479efdd39faa53de9ff23114", // Lagoon - Coinshift Leveraged USPC
            // Gearbox
            "0x683faf5bafd88d4c383ccaf3d61c26af2e164409", // Gearbox - Gami WBTC
          ],
          midasTokens: [
            "0xc462f87f78abdd27b1e41c9ede862275d2c7f36b", // Midas - Turtle Huma PST Vault
          ],
        },
        robinhood: {
          erc4626: [
            "0xd5c6c79692715145098a65d1eb1f2a10c524f8e8", // T3tris - Gami WBTC
          ],
        },
        base: {
          erc4626: [
            "0x776f95321a0285f8bcde149e3264d16dc08da69a", // Spectra - Gami Spectra USDC
          ],
        },
        flare: {
          erc4626: [
            "0x6420a613e936602ca3f1ad5680b3f4d47d473bf1", // Spectra - Flare XRP Yield Prime
          ],
        },
        hemi: {
          erc4626: [
            "0x1e32c96757c07775ca4fc796c4f4311722eaf35e", // Lagoon - Hemi USDC
          ],
        },
        avax: {
          erc4626: [
            "0xb3a2bcb30c1460d88db18b42a29fae2399952874", // Lagoon - USDC Avalanche Core
          ],
          silo: [
            "0x1F0570a081FeE0e4dF6eAC470f9d2D53CDEDa1c5", // Silo - Gami Silo USDC
            "0x0F78Ea587D8E2950319e0b467c665bD2CB73051B", // Silo - Gami Silo AVAX
          ],
        },
        stellar: {
          upshiftStellar: [
            "CCL3WITWFFXIHV2I52ECV5DPIEOFSTU3PBPR53ILPLF2IP5KHECXRUTY", // Upshift - Gami earnUSDC
            "CC6TRAPQD3NK7THUKWPV5SL2JHKQGNXZVB6S6MVYFSLRWAKEFUWZKZ7J", // Upshift - Gami earnXLM
          ],
        },
      },
    },
  },
  "gamma-research": {
    config: {
      methodology: 'Count all assets deposited in Upshift vaults curated by Gamma Research across Ethereum, Monad, and Solana.',
      start: '2025-11-24',
      blockchains: {
        ethereum: {
          upshiftV2: [
            '0x3E4EF6Ccc7E4A045C9d3F48B08813D59Df14e256', // Upshift Gamma BTC Vault
          ],
          erc4626: [
            '0x998D7b14c123c1982404562b68edDB057b0477cB', // Upshift Gamma USDC Vault
          ],
        },
        monad: {
          upshiftV2: [
            '0x36eDbF0C834591BFdfCaC0Ef9605528c75c406aA', // Upshift earnAUSD
          ],
        },
        solana: {
          upshiftSolana: [
            'xxE8UeBpsKQN6njaUkCJfYH1W2QyQus7NAfVMXpcmbF', // Gamma Research USDC Vault (upGammaUSDC)
          ],
        },
      },
    },
  },
  "hakutora": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by Hakutora.',
      blockchains: {
        ethereum: {
          morphoVaultOwners: [
            '0x76c303fA012109eCBb34E4bAf1789c3e9FbEb3A4',
          ],
        },
      }
    },
  },
  "hub-capital": {
    config: {
      methodology: 'Counts the assets deposited in the Lagoon USDC vault curated by Hub Capital.',
      blockchains: {
        ethereum: {
          erc4626: [
            '0xca790385506b790554571cbc9da73f0130cdcfd5', // Lagoon: Hub Capital USDC
          ],
        },
      },
    },
  },
  "invariant-group": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by Invariant Group.',
      blockchains: {
        ethereum: {
          erc4626: [
            '0xc155444481854c60e7a29f4150373f479988f32d',
          ],
        },
        plasma: {
          erc4626: [
            '0x76309a9a56309104518847bba321c261b7b4a43f',
          ],
        },
        hemi: {
          erc4626: [
            '0x614eb485de3c6c49701b40806ac1b985ad6f0a2f', '0xD172B64AA13d892bb5EB35f3482058eAE0BC5B2a',
          ]
        }
      }
    },
  },
  "keyrock": {
    config: {
      methodology: 'Counts all assets deposited in the Morpho vaults curated by Keyrock.',
      blockchains: {
        ethereum: {
          morphoVaultOwners: [
            '0xbA75546ACD56b3a9142f94F179b03970eE4283Fd', // initial owner — Keyrock V1/V2 vaults
          ],
        },
        arc: {
          morpho: [
            '0x5bEfAb92a5A3D60F578Cb51EEb4e4FD50a1e3123', // Keyrock Prime USDC, $75.0M 2026-10-13; curator "Keyrock" per Morpho UI; 100% one MarketV1 market
          ],
        },
      }
    },
  },
  "keyring": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by Keyring Network.',
      blockchains: {
        ethereum: {
          eulerVaultOwners: [
            '0x0B50beaE6aac0425e31d5a29080F2A7Dec22754a',
          ],
        },
        avax: {
          eulerVaultOwners: [
            '0x0B50beaE6aac0425e31d5a29080F2A7Dec22754a',
          ],
        },
      }
    },
  },
  "llamarisk": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by Llama Risk.',
      blockchains: {
        ethereum: {
          morphoVaultOwners: [
            '0x0FB44352bcfe4c5A53a64Dd0faD9a41184A1D609',
          ],
        },
      }
    },
  },
  "m11c": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by M11C.',
      blockchains: {
        ethereum: {
          morphoVaultOwners: [
            '0x71807287926c5195D92D2872e73FC212C150C112',
          ],
        },
      }
    },
  },
  "monarq": {
    config: {
      methodology: 'Count FXRP managed by the Monarq XRP Yield Vault through its on-chain getTotalAssets value.',
      blockchains: {
        flare: {
          upshiftV2: ['0x2439D4bb753A0f3777d4C9011AFacc475ba6B951'],
        },
      },
    },
  },
  "mt-pelerin": {
    config: {
      methodology: 'Sum settled underlying assets in the Mt Pelerin USD, ETH and BTC strategy pools on Lagoon.',
      blockchains: {
        ethereum: {
          erc4626: [
            '0x28663161f9fa2963eb6102b88a741e195e974df6', // USD
            '0xb118de4917f4bac5c3a453ea8de915a7cd84891c', // ETH
            '0xbc6a48b30405cc1660627d8dfb3872505f14bca0', // BTC
          ],
        },
      },
    },
  },
  "muscadine": {
    config: {
      methodology: 'Counts all assets deposited in all vaults curated by Muscadine.',
      blockchains: {
        base: {
          morphoVaultOwners: [
            '0xf35B121bA32cBeaA27716abEfFb6B65a55f9B333', // V2 Prime USDC, WETH, cbBTC, Frontier USDC.
          ],
        },
      }
    },
  },
  "nova-nlp": {
    config: {
      methodology: "Counts the settled USDC NAV reported on-chain by the Nova NLP Lagoon vault on HyperEVM.",
      blockchains: {
        hyperliquid: {
          erc4626: [
            '0xEeEd7BB939d65938Fe8f40dd898Cd5942E32f09E', // Lagoon: Nova NLP (sNLP)
          ],
        },
      },
    },
  },
  "odyssey-digital-am": {
    config: {
      methodology: 'Count settled assets in Odyssey Digital AM funds on Lagoon',
      blockchains: {
        ethereum: {
          erc4626: [
            '0xa00f63e85b3d242568a9edecb48f5e2cf879b07b', // USDC
            '0x2f945864126c6ba1dcadcb97ad114c9ef94f1379', // BTC
            '0x08d7eef35f3e317001fe12c19a32f93307b008b4', // ETH
          ],
        },
      },
    },
  },
  "ouroboros": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by Ouroboros Capital.',
      blockchains: {
        ethereum: {
          morphoVaultOwners: [
            '0x517aBc7f49DFF75b57A88b9970eF35D6e4C3BD49',
          ],
          eulerVaultOwners: [
            '0x517aBc7f49DFF75b57A88b9970eF35D6e4C3BD49',
          ],
        },
        monad: {
          accountableVaults: [
            '0x03ef37626BC7C7B3F6cEA4Bcbfeb7764B51E22fB'
          ]
        }
      }
    },
  },
  "pangolins": {
    config: {
      methodology: 'TVL is the sum of underlying assets deposited in Pangolins-curated ERC-4626 vaults on Morpho and Lista.',
      blockchains: {
        base: {
          morphoVaultOwners: [
            '0xB8108fA53B7228D8bfC84712Ba3B870c78Ab7c2E', // initial owner — Pangolins USDC
          ],
        },
        bsc: {
          erc4626: [
            '0xEB4F6FFB1038E1cCa701e7d53083B37ec5b6Ba33', // Pangolins USDT by Lista
          ],
        },
      }
    },
  },
  "poppie": {
    config: {
      methodology: 'Count all assets deposited in Euler vaults curated by Poppie.',
      blockchains: {
        bsc: {
          eulerVaultOwners: [
            '0xf4d92bC8006836132364B355DB9CfF204466ABc3',
          ],
        },
      },
    },
  },
  "presto": {
    config: {
      methodology: 'Counts all assets deposited in Morpho vaults curated by Presto.',
      blockchains: {
        ethereum: {
          morphoVaultOwners: [
            '0x21d7f2430E33054151AC3963aCBD4813e78cB3C9', // Presto USDC Prime initial owner
            '0xb41437827266a20aB30bf457A81561f7b5e1bE6D', // Presto USDC Forte initial owner
          ],
        },
      },
    },
  },
  "re7": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by Re7 Labs.',
      blockchains: {
        ethereum: {
          morphoVaultOwners: [
            '0x46BA7bCD764a692208781B0Fdc642E272ee597bC',
            '0xE86399fE6d7007FdEcb08A2ee1434Ee677a04433',
            '0x289450B989788b4CFdeC68E8716f3f9fc236990B', // Re7 Confidential Ondo USDC V2 initial owner
          ],
          morpho: [
            '0x5E2339BCb89B42782CEE454B46C7C6f88c0E4f83', // Aerie x Plume USDC Core (Morpho V2)
          ],
          eulerVaultOwners: [
            '0xa563FEEA4028FADa193f1c1F454d446eEaa6cfD7',
            '0x46BA7bCD764a692208781B0Fdc642E272ee597bC',
          ],
          mellow: [
            '0x84631c0d0081FDe56DeB72F6DE77abBbF6A9f93a',
            '0x62F0BAf53959AF18Cab47082f5aB58A5B93e041C',
            '0x8b0e80716c4be087C271E964E0bDc7780d32A2E8',
            '0x2759E4741b370506BE2ccEf898960108e98f2faf',
            '0x4C690C311d8A5aa16eC2a595D4ea3928a73C48d6',
            '0x617895460004821C8DE800d4a644593cAb0aD40c',
            '0x3a828C183b3F382d030136C824844Ea30145b4c7',
            '0x7F43fDe12A40dE708d908Fb3b9BFB8540d9Ce444',
            '0xc65433845ecD16688eda196497FA9130d6C47Bd8',
            '0x7a4EffD87C2f3C55CA251080b1343b605f327E3a',
            '0x82f5104b23FF2FA54C2345F821dAc9369e9E0B26',
          ],
          turtleclub: [
            '0x294eecec65A0142e84AEdfD8eB2FBEA8c9a9fbad',
          ],
          symbiotic: [
            '0x35E44d92E8F738A272Bddbae53d1Dc9490e75Fe7',
          ],
          midasTokens: [
            '0x87c9053c819bb28e0d73d33059e1b3da80afb0cf', // Midas mRe7YIELD
            '0x9fb442d6b612a6dcd2acc67bb53771ef1d9f661a', // Midas mRe7BTC
          ],
        },
        base: {
          morphoVaultOwners: [
            '0xD8B0F4e54a8dac04E0A57392f5A630cEdb99C940',
            '0xE5EAE3770750dC9E9eA5FB1B1d81A0f9C6c3369c', // Re7 USDC V2 initial owner
            '0x289450B989788b4CFdeC68E8716f3f9fc236990B', // Re7 Venice ecosystem USDC V2 initial owner
          ],
        },
        optimism: {
          morphoVaultOwners: [
            '0xf86199f0D9F126CB548f4bc1756b6833121E132C', // Re7 WETH V2 initial owner
          ],
          midasTokens: [
            '0xe7ba07519dfa06e60059563f484d6090dedf21b3', // Midas mRe7ETH
          ],
        },
        sonic: {
          eulerVaultOwners: [
            '0xF602d3816bC63fC5f5Dc87bB56c537D0d0078532',
            '0x46BA7bCD764a692208781B0Fdc642E272ee597bC',
          ],
          siloVaultOwners: [
            '0x3BA1566ED39F865bAf4c1Eb9acE53F3D2062bE65',
          ],
        },
        bob: {
          eulerVaultOwners: [
            '0x46BA7bCD764a692208781B0Fdc642E272ee597bC',
          ],
        },
        berachain: {
          eulerVaultOwners: [
            '0x46BA7bCD764a692208781B0Fdc642E272ee597bC',
          ],
        },
        avax: {
          eulerVaultOwners: [
            '0x7B41b9891887820A75A51a1025dB1A54f4798521',
            '0x3BA1566ED39F865bAf4c1Eb9acE53F3D2062bE65',
          ],
        },
        bsc: {
          eulerVaultOwners: [
            '0x187620a61f4f00Cb629b38e1b38BEe8Ea60d2B8D',
          ],
        },
        wc: {
          morphoVaultOwners: [
            '0x46BA7bCD764a692208781B0Fdc642E272ee597bC',
            '0x598A41fA4826e673829D4c5AfD982C0a43977ca6',
          ],
        },
        polygon: {
          morphoVaultOwners: [
            '0x7B41b9891887820A75A51a1025dB1A54f4798521',
          ],
        },
        unichain: {
          morphoVaultOwners: [
            '0x187620a61f4f00Cb629b38e1b38BEe8Ea60d2B8D',
          ],
        },
        plume_mainnet: {
          morphoVaultOwners: [
            '0x7B41b9891887820A75A51a1025dB1A54f4798521',
            '0x06590Fef209Ebc1f8eEF83dA05984cD4eFf0d0E3',
          ],
        },
        starknet: {
          vesu: [
            '0x7f135b4df21183991e9ff88380c2686dd8634fd4b09bb2b5b14415ac006fe1d',
            '0x52fb52363939c3aa848f8f4ac28f0a51379f8d1b971d8444de25fbd77d8f161',
            '0x2e06b705191dbe90a3fbaad18bb005587548048b725116bff3104ca501673c1',
            '0x6febb313566c48e30614ddab092856a9ab35b80f359868ca69b2649ca5d148d',
            '0x59ae5a41c9ae05eae8d136ad3d7dc48e5a0947c10942b00091aeb7f42efabb7',
            '0x3de03fafe6120a3d21dc77e101de62e165b2cdfe84d12540853bd962b970f99',
          ],
          vesuV2: [
            '0x0635cb8ba1c3b0b21cb2056f6b1ba75c3421ce505212aeb43ffd56b58343fa17', // Re7 ETH
            '0x0486294fe74daf3d964523e7a1f4e5d686f153934b2c183ececa0cab9dd2f3e6', // Re7 Labs Starknet Ecosystem
            '0x01fcdacc1d8184eca7b472b5acbaf1500cec9d5683ca95fede8128b46c8f9cc2', // Re7 STRK
            '0x03976cac265a12609934089004df458ea29c776d77da423c96dc761d09d24124', // Re7 USDC Core
            '0x02eef0c13b10b487ea5916b54c0a7f98ec43fb3048f60fdeedaf5b08f6f88aaf', // Re7 USDC Prime
            '0x073702fce24aba36da1eac539bd4bae62d4d6a76747b7cdd3e016da754d7a135', // Re7 Stable Core
            '0x03a8416bf20d036df5b1cf3447630a2e1cb04685f6b0c3a70ed7fb1473548ecf', // Re7 xBTC
          ],
        },
        tac: {
          eulerVaultOwners: [
            '0xE5EAE3770750dC9E9eA5FB1B1d81A0f9C6c3369c',
          ],
          midasTokens: [
            '0x0a72ed3c34352ab2dd912b30f2252638c873d6f0', // Midas mRe7YIELD
          ],
        },
        linea: {
          eulerVaultOwners: [
            '0xE5EAE3770750dC9E9eA5FB1B1d81A0f9C6c3369c',
          ],
        },
        plasma: {
          eulerVaultOwners: [
            '0xE5EAE3770750dC9E9eA5FB1B1d81A0f9C6c3369c',
          ],
        },
        arc: {
          morpho: [
            '0xabb75DcDAC72ff9a4a3603119B1e6d060f212ECA', // Aerie x Plume USDC Core (Morpho V2)
          ],
        },
        etlk: {
          midasTokens: [
            '0x733d504435a49fc8c4e9759e756c2846c92f0160', // Midas mRe7YIELD
          ],
        },
        solana: {
          kaminoLendVaults: [
            'HJFEPRRRLBfJBfSJaC69r3nMYskViL9Yy1QLLAqjvnW', // Plume x Re7 USDC
          ],
        },
      }
    },
    _meta: {
      timetravel: false, // starknet doesn't support historical queries
      hallmarks: [
        ['2025-06-01', "Start tracking Vesu V1 vaults on Starknet"],
        ['2026-02-10', "Start tracking Vesu V2 vaults on Starknet"],
      ],
    },
  },
  "relend": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by Relend Network.',
      blockchains: {
        ethereum: {
          morpho: [
            '0x0F359FD18BDa75e9c49bC027E7da59a4b01BF32a',
            '0xB9C9158aB81f90996cAD891fFbAdfBaad733c8C6',
          ],
        },
        base: {
          morpho: [
            '0x70F796946eD919E4Bc6cD506F8dACC45E4539771',
          ],
        },
        swellchain: {
          euler: [
            '0xc5976e0356f0A3Ce8307fF08C88bB05933F88761',
          ],
        },
      }
    },
  },
  "sharewoods": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by Sharewoods.',
      blockchains: {
        robinhood: {
          morpho: [
            '0x5FE15021a7C0Ff4A9965b400E474f616451BA128', // Sharewoods RWA USDG
            '0xf8f8654A26bfe134ee290d0b6a749Ba45F03a104', // Sharewoods Classic USDG
          ],
        },
      }
    },
  },
  "sigma-labs": {
    config: {
      methodology: 'Counts the settled NAV (totalAssets) of the Lagoon vaults curated by σ-Labs on Ethereum: Cross-chain USDC Lending (sigmaUSDC), stETH Redemption Carry (rcETH) and Stablecoin Market Making (sigmaLPP). sigmaUSDC lends part of its USDC on other chains and its whole NAV is counted on Ethereum, where the vault lives. Also counted under Lagoon.',
      blockchains: {
        ethereum: {
          erc4626: [
            '0xF02030AB0d7385CE4CC2f7F64b7B44430fB44c89', // Lagoon: Cross-chain USDC Lending (sigmaUSDC)
            '0x2746f31096f23670Caf4043f8b30D8D02405a257', // Lagoon: stETH Redemption Carry (rcETH)
            '0x8595f5eE036e1F7C4f3ca66327Ba5f38C21cb7Fb', // Lagoon: Stablecoin Market Making (sigmaLPP)
          ],
        },
      },
    },
  },
  "singularv": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by singularV.',
      blockchains: {
        ethereum: {
          morphoVaultOwners: [
            '0x46057881E0B9d190920FB823F840B837f65745d5',
          ],
          upshiftV2: ['0x73B04B604DF15A6d920Ee62E228548cD88DD3549'], // SingularV USDC Max Yield
        },
      }
    },
  },
  "sky-money": {
    config: {
      methodology: 'Count all assets deposited in all vaults curated by Sky Money.',
      blockchains: {
        ethereum: {
          morpho: [
            '0x23f5E9c35820f4baB695Ac1F19c203cC3f8e1e11',
            '0xE15fcC81118895b67b6647BBd393182dF44E11E0',
            '0x56bfa6f53669B836D1E0Dfa5e99706b12c373ecf',
            '0xf42bca228D9bd3e2F8EE65Fec3d21De1063882d4',
            '0x2bD3A43863c07B6A01581FADa0E1614ca5DF0E3d'
          ],

        },

      }
    },
  },
  "solon": {
    config: {
      methodology: 'Counts all assets deposited in Morpho vaults curated by Solon on Robinhood Chain and Arc.',
      blockchains: {
        robinhood: {
          morphoVaultOwners: [
            '0xD0340F008bee8F6101cD609E0447cd3d44f8cC84', // Solon curator/owner - auto-tracks current & future vaults
          ],
          morpho: [
            '0xCBB61788fB5A1969C93A222B1a12E4D1A50c6d99', // Solon USDG Vault (explicit fallback)
          ],
        },
        arc: {
          morphoVaultOwners: [
            '0xdD43ee6f3fc4786c62D0727F07F4c668EE9F4F13', // Solon curator/owner on Arc - auto-tracks current & future vaults
          ],
          morpho: [
            '0xD02ece663C03D2786033140c77BB71d85f552b0c', // SolonLend USDC Vault (explicit fallback)
          ],
        },
      }
    },
  },
  "stake-dao-curator": {
    config: {
      methodology: 'Counts all assets deposited in Morpho vaults curated by Stake DAO.',
      start: '2025-11-04',
      blockchains: {
        ethereum: {
          morphoVaultOwners: [
            '0xB0552b6860CE5C0202976Db056b5e3Cc4f9CC765', // Stake DAO governance : frxUSD v1/v2
            '0x52ea58f4FC3CEd48fa18E909226c1f8A0EF887DC', // Stake DAO deployer (Morpho V2)
          ],
          morpho: [
            '0x13AA4f80AD5F06cE4f1A3a3cA58C37059F0EE4c5', // Stake DAO USDC v1
            '0x8EDCC305E633d29BFB383872e79401c506cE9E6f', // Stake DAO USDC v2
          ],
        },
      },
    },
  },
  "steakhouse": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by Steakhouse Financial.',
      blockchains: {
        ethereum: {
          excludedVaults: [ // Waterline's vaults (Morpho lists Waterline as curator), counted under waterline
            '0xbeEF346d7099865208Ff331e4f648f4154DDAa05', // Waterline Reservoir USDC (V1)
            '0xBEeF1f5Bd88285E5B239B6AAcb991d38ccA23Ac9', // Waterline infiniFi USDC (V1)
          ],
          morphoVaultOwners: [
            '0x0000aeB716a0DF7A9A1AAd119b772644Bc089dA8',
            '0x255c7705e8BB334DfCae438197f7C4297988085a',
            '0x0A0e559bc3b0950a7e448F0d4894db195b9cf8DD',
            '0xc01Ba42d4Bd241892B813FA8bD4589EAA4C60672',
            '0xd3e5c0FEB60563dc70ab08B9a7Fdf27B8d04b30b',
            '0x4D7bd498Bb24098Ca281C05519629c605407f71d',
            '0x7E17eC774beCd5f4f129fA5F150046dD0ECe5BB0', // v2 USDC
            '0x328Dc4A2950b4A19fd440e9ffc6e9c3A496AFCFd', // v2 EURC
            '0xec0Caa2CbAe100CEAaC91A665157377603a6B766', // v2 USDT/ETH/AUSD
          ],
          morpho: [
            '0xbEEF00A59B577423653A1526c7009bdE103F542B', // Steakhouse Confidential Prime USDC
            '0x6cbF3Eed95976D226FFB0bEb09550A9407f47b60', // Steakhouse High Yield ETH
            '0xbeef003E31546C7210687f1A7b40d096BE83ec58', // Steakhouse Prime EURC
            '0xbeef009FF4FB1727297BF2526806F4A73E4b99aD', // Steakhouse Prime frxUSD
            '0xbeef06Fc20699603b995bab8AB03a0592BB4C12f', // Steakhouse Prime Instant tGBP
            '0xbeef0c68466183937a22e1F414E8789a45032302', // Steakhouse Prime Instant tGBP
            '0xBEeFf08E1887A11D91B9Ca68c133c08Ae3c4B44f', // Steakhouse Reservoir rUSD
            '0xbeeff8d3F412A586A204085Cf777867d06763b40', // Steakhouse High Yield wstETH
            '0xbeeff9eBE518d1C7E552c4BbfB99487435c4dEc9', // Steakhouse Resolv USR
            '0xbeeffABcd0dB09589Dd21854aa760C52aB4bf04F', // Steakhouse tGBP
            '0xbeEFfc7b7d0604b4afB92628a8E4B09dc01d008A', // Steakhouse High Yield ETH
            '0xF03C521F3F1D122ffFEF451936D483EAB95BE17c', // Steakhouse Prime frxUSD
            '0xBEEFF0DeaC1aBa71EF0D88C4291354eb92ef4589', // AUSD High Yield Term
            '0xBEEfF0d672ab7F5018dFB614c93981045D4aA98a', // Steakhouse High Yield
            '0xBEEFFF7e4EedD83A4a4aB53A68D03eC77C9a57a8', // AUSD Turbo
            '0xBEEFFF506B52B3323c48aFE0Cb405A284F0f9cF2', // cbBTC Turbo
            '0xBEEFFFcbA46C49A24cfBfFc19166e8f089B59300', // ETH Turbo
            '0xBEeF007ECFBfdF9B919d0050821A9B6DbD634fF0', // Techblock x Steakhouse EURCV
            '0xd8A6511979D9C5D387c819E9F8ED9F3a5C6c5379', // Steakhouse High Yield
            '0xBEEFFFC57A26fD8D3b693Ba025ead597DbECEBfe', // USDC High Yield Term
            '0xBEEf3f3A04e28895f3D5163d910474901981183D', // 3F Ecosystem Vault
            '0xBeefF08dF54897e7544aB01d0e86f013DA354111', // Steakhouse Prime
            '0x6f48cE6380693808682E43140E3Eeb877a096Aa1', // USDC T-Prime Instant
            '0xBEEFFF4716a49418D69c251cab8759bB107e57C8', // USDC Turbo
            '0xBEEFFFDE1CABD3d8A3cd4fd5e04DbA51B9D4Ac39', // XAUT Turbo
            '0xbeef04cCAfe3FB25dEc704afe592e846B8C7fd06', // Steakhouse ARSs
            '0xBEEFFF9291CB0898ae42626C662f3175d4B69F7F', // Steakhouse High Yield Turbo USDT
            '0xbeef0A65206ba55319851836c91f3Fd8864a2E39', // Project Nexus Prime Alpha Vault
            '0xbeef06DB5Aad37A31a99Ae8aE3120618845c5A23', // Grove x Steakhouse USDG
            '0xbeef05061FE51eA482BD1b68041353490b3a5934', // Grove x Steakhouse USDG
            '0xbeef0819C768893e9E29189429C25339DFbE7BA5', // Grove x Steakhouse USDG
            '0xBeEff4fD39F8e48b6a6e475445D650cb11e9599F', // Grove x Steakhouse RLUSD
            '0xbeef08Db223ad823164A4B13CBD6bd8b5d507b41', // Grove x Steakhouse PYUSD
          ],
          mellow: [
            '0xBEEF69Ac7870777598A04B2bd4771c71212E6aBc',
            '0x9707f14B6c8200CBf6c6F2c5498D1D0019A5f15A',
            '0x4C797D53f4772325A8aDFd509F13A2d60Daa7d02',
            '0x5E362eb2c0706Bd1d134689eC75176018385430B',
          ]
        },
        base: {
          morphoVaultOwners: [
            '0x0A0e559bc3b0950a7e448F0d4894db195b9cf8DD',
            '0x0000aeB716a0DF7A9A1AAd119b772644Bc089dA8',
            '0x639bfA26472906Ccd40513408284a8aD292bC5D6',
            '0x351D76EC45f0aD6Deb498806F1320F75F861a114', // v2 USDC
            '0x8A7cDA8322FB96d3457A5b32C8869A7B1A5b1DB7', // v2 EURC
            '0x769699C75c4E17ebd5D678A9c58776179DDC254B', // v2 XSGD
          ],
          morpho: [
            '0xbEeF006fb43820C864894892db0eCFEee3FdF587', // Riva x Steakhouse USDC
            '0xbeEf00890534C736186f3126187Da80c961EdCa1', // Riva x Steakhouse EURC
            '0xbeeff2490FEffa212faC2f6553682C219E6a8845', // Steakhouse High Yield USDC Edition
            '0xBEEFFFdeADc2c172130Ac4C5Ae48c8D4708BFb40', // ETH Turbo
            '0xBeEFDebfaea8350Ce8C4b3a6B7E5FE629c9e27A8', // Steakhouse Morpho V2
            '0xbeEf003c7df2AB8dEF9Fbfc4B233CC13f83D1dA5', // Steakhouse Morpho V2
            '0xBeEF00fc6e87dE086A0e29169A2f6e25cF5C11a9', // Steakhouse Morpho V2
            '0xbeef00b4ebc8094A60006D75B277d30480e0a6D8', // Steakhouse Morpho V2
            '0xBeEF00283d2b26a55F56B9f8c283b25e9a22E95b', // Steakhouse Morpho V2
            '0xBEEff02DE231f8B08c627C769edC73e7AcE47264', // Steakhouse Morpho V2
            '0xBEEFFFe68dFc2D3BD1ABdAd37c70634973b16478', // USDC Turbo
            '0xBeEfF0be997Cca5B1c13A7433c2004637975739e', // Ethena x Steakhouse USDC (deployed via a factory wrapper, missed by the owner filter)
            '0xbeef0786756810478b88982DE00F3CD7fdB8e7c7', // Grove x Steakhouse USDC
            '0xbeef0Eb37DdB8f88BDf167c498c6429676fF7947', // Grove x Steakhouse USDC
            '0xbeef0e6B6EC67b1E56bb938782f445473441bf15', // Techblock x Steakhouse USDC
            '0x34ddDAb96C40788FC94eabeEFF71e2082d85Fc0E', // Ethena USDC Turbo
          ],
        },
        corn: {
          morphoVaultOwners: [
            '0x84ae7f8eb667b391a5ae2f69bd5a0e4b5b77c999',
          ],
        },
        unichain: {
          morphoVaultOwners: [
            '0x0A0e559bc3b0950a7e448F0d4894db195b9cf8DD',
            '0x0000aeB716a0DF7A9A1AAd119b772644Bc089dA8',
          ],
        },
        arbitrum: {
          morphoVaultOwners: [
            '0x0000aeB716a0DF7A9A1AAd119b772644Bc089dA8',
            '0x0A0e559bc3b0950a7e448F0d4894db195b9cf8DD',
            '0xca9f621aAFD28d0F2decFb69Db0d9e6393A9f5ee',
            '0x0b1aA22117E38f260e0F3aB3b0F12a22c2691ffC', // v2 USDT0/USDC
          ],
          morpho: [
            '0xBEEFFF13dD098De415e07F033daE65205B31A894', // USDC Turbo
            '0xBEEFFFFE0E9b26bBe3B5cE851539366991C3BF39', // XAUT0 Turbo
            '0xbeeFf72B77e7584a450E887125F25E8D8819016a', // Steakhouse USDG Pro
            '0xbeeff96dD606189562dDBBdE0cdB1c13f984680b', // Steakhouse High Yield USDC
            '0xbeefff50b7Bb6D1a6c6A9b97b60b5cAa24B6b5CC', // Steakhouse High Yield USDT
          ],
        },
        katana: {
          morphoVaultOwners: [
            '0x0A0e559bc3b0950a7e448F0d4894db195b9cf8DD',
            '0xe6FC2a011153DD5a230725a9F0c89a9c81aB4887',
            '0x627e54a84134Ffb3C8ee85A5A675CD50C2dB239B', // Morpho V2
          ],
        },
        monad: {
          morphoVaultOwners: [
            '0x0000aeB716a0DF7A9A1AAd119b772644Bc089dA8',
            '0xd546dc0db55c28860176147b2d0fefcc533ecf08',
            '0x2b1D7d0CE2816C83c9bABe48b2FB545488139DCD',
            '0x706931c18022d7Af5a76350545B93aBFB54B62FC',
            '0x96632d28Ac99A3edAb5F7B223a88d8fAf9004178', // Ethena x Steakhouse mUSD
          ],
          morpho: [
            '0xBEEF0C61DA39F7EA2bFa7B0f9d6338A3a2DD2fF0', // Steakhouse USDC
            '0xBEEF067C9D2591aCCAB7d1C336a41ca3bd45b8f5', // Steakhouse mUSD
            '0x7f8DC4d700964ce0a288A10cE1D904a1300354Be', // Steakhouse USDC Reserved
            '0x7c3Bfb0FD70e6591d1747d12EAFCf329C904f35F', // Steakhouse mUSD Reserved
          ],
        },
        polygon: {
          morphoVaultOwners: [
            '0x0A0e559bc3b0950a7e448F0d4894db195b9cf8DD',
            '0x0000aeB716a0DF7A9A1AAd119b772644Bc089dA8',
          ],
          morpho: [
            '0xBEEf0F82E269760429BE6255Fa00821b7e4b592A', // Steakhouse Prime
          ],
        },
        robinhood: {
          morpho: [
            '0xBeEff033F34C046626B8D0A041844C5d1A5409dd', // Steakhouse USDG
            '0xbEeFF0fb1Dc19344A87b8479dAb60A2e16160737', // Ethena x Steakhouse USDG
            '0xBEEff039907422219Fb367e525954DDC092854d9', // Grove x Steakhouse USDG
            '0xbeEfFF136E3684273e6aA75A1669B784B373A4FD', // Steakhouse Turbo USDG
            '0xB97a135C344862bbacbB585A3B0Db051698CF905', // Ethena USDG Turbo
          ],
        },
        arc: {
          morpho: [
            '0xbeef0016cb2Fd5C352ea7CA08a9f54739DFa7298', // Steakhouse Prime USDC
            '0xbeef0007d5A04246F5382957035Df34f7e82102e', // Steakhouse Prime USDC
            '0xbeef00be37BdE921BAE06fad223125BAB16c41D1', // Steakhouse Prime EURC
            '0xbeeff419ECc98763045E0A26490b62aDfb9103C1', // Steakhouse High Yield USDC (Morpho V2)
          ],
        },
        xlayer: {
          morpho: [
            '0xbEEFf8a9057E146E38a1853bdf2c5528184F2Ad4', // Steakhouse USDC
            '0xBeeFf2E26d8181CA5711741d7AFc780304825BD0', // Steakhouse USDC
          ],
        },
        solana: {
          kaminoLendVaultAdmins: [
            '9ceRgz579BcfWogs3RE11FKNQaWW7Lmtnev3MXspxUjF',
          ],
        },
      }
    },
  },
  "tanken-capital": {
    config: {
      methodology: 'Count all assets deposited in all vaults curated by Tanken Capital.',
      blockchains: {
        base: {
          erc4626: [
            '0xebc6c7883ca32ef9484740ba32a816f5f88b7a41', // Tanken Capital vault (IPOR Fusion, Morpho, Euler)
          ],
        },
        ethereum: {
          erc4626: [
            '0xca7c196f00e04A5e1c71B91476d0d58f82499734', // Tanken USDC vault (Morpho Blue)
          ],
        },
      }
    },
  },
  "taulabs": {
    config: {
      methodology: 'Count all assets deposited in TAU Labs vaults.',
      blockchains: {
        ethereum: {
          erc4626: [
            '0xb0f56bb0bf13ee05fef8cd2d8df5ffdfcac7a74f',
            '0x6f66b845604dad6e80b2a1472e6cacbbe66a8c40',
            '0x43a32d4f6c582f281c52393f8f9e5ace1d4a1e68',
            '0xe48cdd5ecec5aa53e630a7b4df12f79067b68dac',
            '0x63103375659d0aa94e9f35df15be01a3dd1ae9c0',
            '0xc50b2d51fd1e2ac67a9c09eaf63c24ea2465c64b',
            '0xc2a119ea6de75e4b1451330321cb2474eb8d82d4',
            '0x60e36a79c3d21120350e39b5ea59ae26b75ae74c',
            '0xd36f53497507e948df9f277cf8c3ececb09a1c1d',
            '0x604117f0c94561231060f56cd2ddd16245d434c5',
            '0xad685fec2066d7f5436f5804882998ba79725706',
            '0xdf8a0d3c90462c4c9b5a8697c119fa67cb84a874',
            '0x5fe86b1adee4b18f6a8c55ea0bdbb55e2e445159'
          ],
        },
        flow: {
          erc4626: [
            '0xc52E820d2D6207D18667a97e2c6Ac22eB26E803c',
          ]
        },
        plasma: {
          erc4626: [
            '0x0a71624ab3e8101f78d95dfc81e0f1f31128ed7a',
          ]
        },
        base: {
          erc4626: [
            '0x01a6ff6eb333c1393ef424f5894b18367f1499a8',
            '0xe883426b4fc84a7f5cc86415cabbef43e73a4cc8',
            '0x19ba57ba620a94d57b0d408d5eadb94bcdb8c69c',
            '0x4cff826ed74ecf74374f691fe454c2c847645f75',
            '0x0c755ef12fa9fa3e857fa2464cfc52deb4878265',
            '0x7f1f605e755c06d428a80db3d473fc46a14ee2cb',
            '0xfb132f4c6d9dcf4f80483ea7d96c5a5dccfcfe83',
            '0xbe49dd45d9d28f2380cbee3e57a8243e736e4552',
            '0x79505efad14d289c84a71c28369b944ada25b131',
            '0x31744e44d6af88225c1dbefbe5df8308faea641b',
            '0xCd19f18884bf388b866D05cDd1ae351133821F01',
            '0x01DBDB9748ECf71B1fFbb62f5cB41318531bA362',
            '0xB05aAB0b437a2776F84faE6EAD990420BE6FE98D', // Tokenized Stocks Yield (TAUTSYV)
          ]
        }
      }
    },
  },
  "telosc": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by TelosC.',
      blockchains: {
        plasma: {
          eulerVaultOwners: [
            '0x7054b25D47b9342dA3517AD41A4BD083De8D3f70',
            '0x7d07BFdd01422D7b655B333157eB551B9712dCd8',
          ],
          excludedVaults: [
            '0x138c289Bb8b855CF271305C8bcf91DC31Ba30194', // Stream xUSD, collapsed Nov 2025
          ],
        },
        ethereum: {
          eulerVaultOwners: [
            '0x7054b25D47b9342dA3517AD41A4BD083De8D3f70',
            '0x7d07BFdd01422D7b655B333157eB551B9712dCd8',
          ],
          excludedVaults: [
            '0xf1BA8c5Ca5aB011d06f31e64DaD313d204aCb9Eb', // Stream xUSD, price flaps 1.27 / 0.01
            '0x0f080Bf8Ba818001EcfB2f461708D8484323D0cE', // PT-xUSD-18DEC2025
          ],
        }
      }
    },
  },
  "term-finance-parity": {
    config: {
      methodology: 'Counts all assets deposited in the Parity vaults on Morpho, curated by Term Finance.',
      start: '2026-04-23',
      blockchains: {
        // Parity vaults: pcUSDC, pcETH, pcHYUSDC
        ethereum: {
          morphoVaultOwners: [
            '0xbfFcAdCd5549cC378693108BcD4435776A6fa795',
          ],
        },
        arbitrum: {
          morphoVaultOwners: [
            '0xbfFcAdCd5549cC378693108BcD4435776A6fa795',
          ],
        },
      }
    },
  },
  "trinity-protocol": {
    config: {
      methodology: 'Tracks USDC in the Trinity Protocol MetaMorpho vault on Morpho Blue.',
      blockchains: {
        arbitrum: {
          morphoVaultOwners: [
            '0xA3336Bb25F231Fa25E66D2DDA3a9Aa0ed8be09DB',
          ],
        },
      },
    },
  },
  "tulip-capital": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by Tulip Capital.',
      blockchains: {
        ethereum: {
          morphoVaultOwners: [
            '0x59e608E4842162480591032f3c8b0aE55C98d104',
          ],
          eulerVaultOwners: [
            '0x7c615e12D1163fc0DdDAA01B51922587034F5C93',
          ],
          turtleclub: [
            '0x6Bf340dB729d82af1F6443A0Ea0d79647b1c3DDf',
            '0x7895a046b26cc07272b022a0c9bafc046e6f6396',
            '0x686c83Aa81ba206354fDcbc2cd282B4531365E29',
          ],
          erc4626: [
            "0x936facdf10c8c36294e7b9d28345255539d81bc7", // Lagoon: RockSolid rock.rETH
            "0xb09f761cb13baca8ec087ac476647361b6314f98", // Lagoon: Flagship cbBTC
            "0x7a12D4B719F5aA479eCD60dEfED909fb2A37e428", // Lagoon: RockSolid Looped ETH Vault
            "0xce0b790ae0d8cf91e01f3fb69025e14569b574f3", // Lagoon: Tulipa USDC
            "0xaa1d6fa2bc21d5518dcbb0fa37e07b44c9899d26", // Ember: Tulipa Multi-Asset RWA (tulPRWA)
            "0xbfda6fb6e61bdeb2a2ce3befebbd4939d0d828aa", // Ember: Enigma ONE USD, co-managed with Hilbert
          ],
        },
        berachain: {
          eulerVaultOwners: [
            '0x18d23B961b11079EcD499c0EAD8E4F347e4d3A66',
          ],
        },
        bob: {
          eulerVaultOwners: [
            '0x7c615e12D1163fc0DdDAA01B51922587034F5C93',
          ],
        },
        bsc: {
          eulerVaultOwners: [
            '0x7c615e12D1163fc0DdDAA01B51922587034F5C93',
          ],
        },
        avax: {
          erc4626: [
            "0x3048925b3ea5a8c12eecccb8810f5f7544db54af", // Lagoon: Turtle Avalanche USDC
            "0xb893c8d7000e0408eb7d168152ec7fefdd0d25e3", // Lagoon: Turtle Avalanche BTC.b
          ],
        },
        tac: {
          erc4626: [
            "0x279385c180f5d01c4a4bdff040f17b8957304762", // Lagoon: Noon USN TAC
          ],
        },
        monad: {
          erc4626: [
            "0x0da39b740834090C146dC48357f6A435a1Bb33b3", // Lagoon: MuDigital Tulipa USDC
            "0x09ca6b76276ec0682adb896418b99cb7e44a58a0", // Gearbox: Tulipa MON v3
          ]
        },
        base: {
          erc4626: [
            "0x61a8606e04d350dfa1d1aaa68b37260746ae47d4", // Creditcoop: Tulipa Credit Vault
            "0x9c2dcdbdb3f0a0f628d1112bbcabd9ae75353df3", // Ember: Syntetika BTC Hilbert Basis+ (hBTC), co-managed with Hilbert
          ]
        }
      }
    },
  },
  "unblock-equity": {
    config: {
      methodology:
        'Sum of totalAssets() across all UnblockEquity MetaMorpho V2 vaults on Base. Each vault accepts USDC deposits and lends against tokenized residential property liens (ERC-1155). Vaults are segmented by borrower verification level (Verified/Prime/Standard), recovery type (Lien-Only/Foreclosure), and escrow tier (None/BR3/BR6/BR12).',
      start: 1774396800, // 2026-03-25 UTC — Phase 06.1 deployment date
      blockchains: {
        base: {
          morphoVaultOwners: [
            '0x6D9DA17560d584bB03255905ab42C2F4d67eA9B4',
          ],
        },
      },
    },
  },
  "unified-labs": {
    config: {
      methodology: 'Count all assets deposited in vaults curated by Unified Labs.',
      blockchains: {
        base: {
          morpho: [
            '0xb88A0269C0b7E665F15DE46F634e02cE81E361c9', // SoSoValue x Unified Labs USDC (Morpho V2); curator "Unified Labs" per api.morpho.org
          ],
        },
        monad: {
          morphoVaultOwners: [
            '0x75B3C335B85C931B1eE7BEeB3c0e40429F002373',
          ],
          morpho: [
            '0x35E4f3111B37135B1A8EBd72d8cBC9624AeE863a',
            '0x0ED3615ff949C8A34D15441970900E849A3409FC',
          ],
        },
      },
    },
  },
  "valos": {
    config: {
      methodology: 'Counts the AUSD managed by the Valos institutional private credit vault using convertToAssets(totalSupply()).',
      start: '2026-02-13',
      blockchains: {
        monad: {
          accountableVaults: [
            '0x8d3F9f9Eb2f5E8B48EFBB4074440D1E2A34Bc365',
          ],
        },
      },
    },
  },
  "varlamore-capital": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by Varlamore Capital.',
      blockchains: {
        ethereum: {
          siloVaultOwners: [
            '0xd8454B3787c6Aab1cf2846AF7882f8c440C3903d',
          ],
        },
        arbitrum: {
          siloVaultOwners: [
            '0xd8454B3787c6Aab1cf2846AF7882f8c440C3903d',
          ],
        },
        sonic: {
          siloVaultOwners: [
            '0xd8454B3787c6Aab1cf2846AF7882f8c440C3903d',
          ],
        },
        avax: {
          siloVaultOwners: [
            '0xd8454B3787c6Aab1cf2846AF7882f8c440C3903d',
          ]
        }
      }
    },
    _meta: {
      hallmarks: [['2026-02-23', 'broken Stream finance vaults blacklisted']],
    },
  },
  "vault-bridge": {
    config: {
      methodology: 'Count all assets are deposited in all vaults curated by Vault Bridge and its partners.',
      blockchains: {
        ethereum: {
          erc4626: [
            '0x3DD459dE96F9C28e3a343b831cbDC2B93c8C4855',
          ],
        },
      }
    },
  },
  "birch-hill": {
    config: {
      blockchains: {
        base: {
          morphoVaultOwners: [
            '0xbCC5C59E64B0Ff3a3Ee5eAb74BE7c787A0a438F1',
          ],
        },
      }
    },
  },
  "waterline": {
    config: {
      methodology: 'Counts all assets deposited in Morpho vaults curated by Waterline.',
      blockchains: {
        ethereum: {
          morpho: [
            '0xBEeFF047C03714965a54b671A37C18beF6b96210', // Waterline Reservoir USDC (V2)
            '0xAb5955EB671d150527f8E61A42B703832F86616C', // M1 USDC (V2)
            '0xbeEFF75262b2eC16a3C62a807F02EE7627654931', // Waterline InfiniFi USDC (V2)
            '0x7d4741ba166B21cf3168A9A0ea71388531C52FF7', // Tenbin USDC (V2)
            '0xbeEF346d7099865208Ff331e4f648f4154DDAa05', // Waterline Reservoir USDC (V1)
            '0xBEeF1f5Bd88285E5B239B6AAcb991d38ccA23Ac9', // Waterline infiniFi USDC (V1)
          ],
        },
      },
    },
  },
  "yearn-curating": {
    config: {
      methodology: 'Counts all assets that are deposited in all vaults curated by Yearn.',
      blockchains: {
        ethereum: {
          morphoVaultOwners: [
            '0x0Dca0FDC170baA4CA9c1dCd37Ffe01f97bCfD504',
            '0xFc5F89d29CCaa86e5410a7ad9D9d280d4455C12B',
            '0x50B75d586929Ab2F75dC15f07E1B921b7C4Ba8fA',
            '0x75a1253432356f90611546a487b5350CEF08780D',
          ],
        },
        base: {
          morphoVaultOwners: [
            '0xFc5F89d29CCaa86e5410a7ad9D9d280d4455C12B',
            '0x50b75d586929ab2f75dc15f07e1b921b7c4ba8fa',
            '0x75a1253432356f90611546a487b5350CEF08780D',
          ],
        },
        katana: {
          morphoVaultOwners: [
            '0xFc5F89d29CCaa86e5410a7ad9D9d280d4455C12B',
            '0x518C21DC88D9780c0A1Be566433c571461A70149',
            '0x50b75d586929ab2f75dc15f07e1b921b7c4ba8fa',
            '0x75a1253432356f90611546a487b5350CEF08780D',
          ],
          // ausd: [  // already counted as part of yearn
          //   '0x93Fec6639717b6215A48E5a72a162C50DCC40d68'
          // ],
          // morphoSushi: [
          //   '0x9A6bd7B6Fd5C4F87eb66356441502fc7dCdd185B',
          //   '0x8Fb1c10Ad4417EcA341a1D903Ff437d25ff87a4e',
          //   '0xAa0362eCC584B985056E47812931270b99C91f9d',
          //   '0x80c34BD3A3569E126e7055831036aa7b212cB159',
          //   '0xE007CA01894c863d7898045ed5A3B4Abf0b18f37',
          // ],
        },
        arbitrum: {
          morphoVaultOwners: [
            '0xFc5F89d29CCaa86e5410a7ad9D9d280d4455C12B',
            '0x50b75d586929ab2f75dc15f07e1b921b7c4ba8fa',
            '0x75a1253432356f90611546a487b5350CEF08780D',
          ],
        },
        hyperliquid: {
          morphoVaultOwners: [
            '0xFc5F89d29CCaa86e5410a7ad9D9d280d4455C12B',
            '0x50b75d586929ab2f75dc15f07e1b921b7c4ba8fa',
            '0x75a1253432356f90611546a487b5350CEF08780D',
          ],
        },
      }
    },
  },
  "dirac-classic-curation": {
    config:{
      methodology: "Counts assets deposited in the Morpho Vault V2 vaults curated by Dirac, discovered on-chain via the DefiLlama curators registry by their deployer/owner address (morphoVaultOwners). One of Dirac Finance's two curation modes; the other is delta-neutral DiracVault strategies (dirac-delta-neutral-curation)",
      blockchains:{
        base: {
          // Dirac vault deployers (current + legacy) = the initial owner emitted by
          // the Morpho VaultV2 factory's CreateVaultV2 event.
          morphoVaultOwners: [
            '0x317848EBa554a92d34a763C4175C38170753ea8A',
            '0x7d45718c79186Da8889111b5D8d7eDe6d128fb14',
          ],
        },
        robinhood: {
          // Dirac vault deployer on Robinhood (earn / Morpho-only chain, no
          // delta-neutral stack).
          morphoVaultOwners: [
            '0x56d119aa73062e69c688870e1d22f589f4fa69c1',
          ],
        },
      }
    }
  },
  "hedgehood-share-lending": {
    config: {
      methodology: 'Counts USDG deposited in the HedgeHood-curated Morpho Vault V2 (hhUSDG), including assets lent against Stock Yield fund shares. Uses the standard curator accounting and is marked doublecounted because the vault supplies Morpho Blue. Pledged fund shares and their underlying assets are excluded.',
      start: 1793674144, // 2026-11-03 02:49:04 UTC, block 104721572: vault moved to the v2.1 market
      blockchains: {
        robinhood: {
          // EOA-deployed and transferred to the HedgeHood Safe; owner discovery would miss it.
          morpho: ['0x54Bc097643BB9fd4ab004f11859893655529E954'], // hhUSDG
        },
      },
    },
  },
  "navi-curator": {
    config: {
      methodology: "Counts total_assets of the NAVI vaults on Sui (USDC and SUI, Prime and High Yield), found on-chain by their navi_vault::Vault type, and totalAssets() of the Lagoon vaults curated by NAVI Protocol on Ethereum. The NAVI vaults supply into NAVI lending markets, and Lagoon deposits are bridged to Sui and supplied through NAVI vaults, so they are also counted under NAVI Lending and Lagoon.",
      blockchains: {
        ethereum: {
          erc4626: [
            '0x47491305479635357df29fe0cb6f1af10e51d4da', // Lagoon: USDC High Yield (nUSDC)
          ],
        },
        sui: {
          naviVaultPackages: [
            '0x51cecaacaed0bd436f04ebbd8ba0ca1627c9c4d0e54ad28eff095ca78591518c', // navi_vault original package
          ],
        },
      },
    },
    _meta: {
      timetravel: false, // sui vaults are read at their latest state
    },
  },
  "allez-labs": {
    config: {
      methodology: 'Counts the assets (AUM) of all Kamino Lend vaults whose vault admin is the Allez Labs Squads multisig, plus the AUM of active Exponent strategy vaults whose curator role is an Allez Labs multisig. The vaults deploy into Kamino Lend and Exponent, so these assets are also counted under those protocols.',
      start: '2025-04-15', // Allez SOL and USDC Kamino vaults created
      blockchains: {
        solana: {
          kaminoLendVaultAdmins: [
            'A11EznxnJM3JrjUvAq16wqoVyPRNz522mdQm6mSmzMeR', // Allez Labs Squads multisig vault
          ],
          exponentVaultCurators: [
            'A11EznxnJM3JrjUvAq16wqoVyPRNz522mdQm6mSmzMeR', // Allez Labs Squads multisig vault
            '9dHdYtRv6tHDoBChKQFijyZiFKWhJrGeLFBf1HjDTefa', // Allez Labs multisig, OnRe Yield Plus vault
          ],
        },
      },
    },
    _meta: {
      timetravel: false, // both Kamino and Exponent vaults are read at their latest on-chain state
    },
  },
}

const allProtocols = {}
for (const [name, { config, _meta }] of Object.entries(configs)) {
  allProtocols[name] = Object.assign(getCuratorExport(config), _meta || {})
}

module.exports = allProtocols
