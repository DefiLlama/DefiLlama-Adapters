const { sumERC4626VaultsExport2 } = require('../projects/helper/erc4626')
const { buildProtocolExports } = require('./utils')

// Chain config: an array of vault addresses, or { vaults, stakingVaults?, tokenAbi?, balanceAbi?, permitFailure? }.
// Abis default to the OG 4626 asset()/totalAssets(); set tokenAbi/balanceAbi (per chain or in _options)
// for vaults that expose them under other names. stakingVaults are summed the same way into the staking bucket.
const chainExtraKeys = new Set(['vaults', 'stakingVaults', 'tvl', 'staking', 'pool2', 'borrowed', 'vesting'])

function erc4626ExportFn(chainConfigs, options = {}) {
  const result = {}
  Object.entries(chainConfigs).forEach(([chain, config]) => {
    const { vaults = [], stakingVaults = [] } = Array.isArray(config) ? { vaults: config } : config
    const opts = { ...options }
    if (!Array.isArray(config))
      for (const [k, v] of Object.entries(config)) if (!chainExtraKeys.has(k)) opts[k] = v
    result[chain] = { tvl: vaults.length ? sumERC4626VaultsExport2({ vaults, ...opts }) : () => ({}) }
    if (stakingVaults.length) result[chain].staking = sumERC4626VaultsExport2({ vaults: stakingVaults, ...opts })
  })
  return result
}

const configs = {
  'webera': {
    start: '2025-02-18',
    berachain: [
      '0x55a050f76541C2554e9dfA3A0b4e665914bF92EA',
      '0x4eAD3867554E597C7B0d511dC68ceaD59286870D',
      '0xCf1bfB3F9dc663F6775f999239E646e0021CCc0B',
      '0x396A3D0B799B1a0B1EaA17e75B4DEa412400860b',
      '0xc06B9E2a936A656c13df32a6504C8422189203CE',
    ],
  },
  'pok-vault': {
    bsc: ['0x5a791CCAB49931861056365eBC072653F3FA0ba0'],
  },
  'goldlink': {
    methodology: 'Delta neutral farming in GMX Vault',
    start: '2024-05-25',
    doublecounted: true,
    arbitrum: ['0xd8dd54df1a7d2ea022b983756d8a481eea2a382a'],
    avax: ['0xbE6eB54D1e96CC59338BE9A281d840AcE82df095'],
  },
  'k-bit': {
    methodology: "K-BIT Vault is a core component of the K-BIT ecosystem, enabling users to participate in the platform by depositing USDT and receiving KLP tokens in return.",
    klaytn: [
      '0x2fb5AAbf9bbc7303eB48D154F57de5cCe158FC2c',
      '0x918d506f1adea933727154c67594bd25010db17b',
    ],
  },
  'swell-swbtc': {
    doublecounted: true,
    ethereum: ['0x8DB2350D78aBc13f5673A411D4700BCF87864dDE'],
  },
  'snowbl-capital': {
    base: [
      '0x0e1a8354e10057092ecb7218b784c0c21710db91', // sUSD
      '0xffa67bd20e656f1c7873525df81728e9d26c8ee2', // sETH
      '0xf423393e84ca810e1955a7806d1cd84d18099809', // sBTC
    ],
  },
  'return-finance': {
    doublecounted: true,
    ethereum: [
      '0x4D7F26a161a3e1fbE10C11e1c9abC05Fa43DdE67',
      '0x4cba5780Dcbee1c8B5220D24f4F54e14D796a31C',
      '0xD8785CDae9Ec24b8796c45E3a2D0F7b03194F826',
      '0xc2d4d9070236bA4ffefd7cf565eb98d11bFeB8E1',
      '0x2C2f0FFbFA1B8b9C85400f1726e1bc0892e63D9F',
    ],
    avax: [
      '0x0271A46c049293448C2d4794bCD51f953Bf742e8',
      '0x3A3dAdbca3ec5a815431f45eca33EF1520388Ef2',
    ],
    polygon: ['0x0271A46c049293448C2d4794bCD51f953Bf742e8'],
    base: [
      '0x367F44Fbd5a9c2fDBF18D98F0DAbF15e22da7194',
      '0x3936bC108A503c301e4A7D9A8937ae5ab1B10Fd6',
    ],
  },
  'kelp-gain': {
    doublecounted: true,
    methodology: "TVL corresponds to the sum of rsETH from all active loans managed by the pool and the rsETH balance held within the pool across all of the GAIN vaults.",
    ethereum: [
      '0xe1B4d34E8754600962Cd944B535180Bd758E6c2e',
      '0xc824A08dB624942c5E5F330d56530cD1598859fD',
      '0x11eAA7a46afE1023f47040691071e174125366C8',
      '0x9694ab1b52E51E56390EC5fD3e6f78DaAE97c312',
      '0x4f4f221ff09b01dFD2Ef2206da581262b04B9858',
    ],
  },
  'untangled-yield': {
    celo: ['0x2a68c98bd43aa24331396f29166aef2bfd51343f'],
    polygon: ['0x3f48e00CFEba3e713dB8Bc3E28d634578c553e32'],
    arbitrum: ['0x4a3F7Dd63077cDe8D7eFf3C958EB69A3dD7d31a9'],
  },
  'ggpVault': {
    avax: [
      '0xdF34022e8a280fc79499cA560439Bb6f9797EbD8',
      '0x36213ca1483869c5616be738Bf8da7C9B34Ace8d',
    ],
  },
  'earngrid': {
    methodology: 'Automated USDC yield vault on Base — aggregates MetaMorpho strategies. TVL via totalAssets().',
    doublecounted: true,
    base: ['0xd3f4b7044ee61F38541668d5FBcdCbd6cb90D745'],
  },
  'eva': {
    ethereum: [
      '0x741bD193B6b40f8703d2e116FD1965421f290F58', // USDC vault
      '0x501eBf66d76A96D4FB26ccead42957653e16B8B8', // USDT vault
      '0xdBECD077c1C2feFDCB75f547d1b5a73BF8207e4C', // WETH vault
    ],
    start: '2026-03-24',
  },
  'astake': {
    methodology: "Calculates the total amount of ASTR tokens deposited in the ERC4626 vault",
    astar: ['0x0DC6E8922ac0ECa8287ba22Db14C9Ac9317ed18F'],
  },
  'maxapy': {
    doublecounted: true,
    methodology: "Counts total value locked in ERC4626 vaults",
    hallmarks: [
      ['2024-10-23', "Beta Launch"],
      ['2025-04-22', "V1 Launch"],
    ],
    ethereum: ['0x9847c14fca377305c8e2d10a760349c667c367d4'],
    polygon: [
      '0xe7fe898a1ec421f991b807288851241f91c7e376',
      '0xa02aa8774e8c95f5105e33c2f73bdc87ea45bd29',
    ],
    base: [
      '0x7a63e8fc1d0a5e9be52f05817e8c49d9e2d6efae',
      '0xb272e80042634bca5d3466446b0c48ba278a8ae5',
    ],
  },
  'generic-money': {
    methodology: "TVL counts the total assets on Generic Money's vaults which back gUSD and g-units.",
    ethereum: [
      '0x4825eFF24F9B7b76EEAFA2ecc6A1D5dFCb3c1c3f',
      '0xB8280955aE7b5207AF4CDbdCd775135Bd38157fE',
      '0x6133dA4Cd25773Ebd38542a8aCEF8F94cA89892A',
    ],
  },
  'paimon': { bsc: ['0x8505c32631034A7cE8800239c08547e0434EdaD9'], },
  'sova': { base: ['0xdFc4047620bd71F3dd781f1048f6890b76281D36'], },
  'altura': {
    // vault has held no liquidity and paid no withdrawals since 2026-06-23; totalAssets() is an oracle NAV re-reported unchanged since then
    deadFrom: '2026-06-24',
    hyperliquid: ['0xd0Ee0CF300DFB598270cd7F4D0c6E0D8F6e13f29'],
  },
  'lendle-vault-allocator': {
    doublecounted: true,
    methodology: 'TVL accounts for all assets deposited into the Vaults.',
    mantle: [
      '0xE12EED61E7cC36E4CF3304B8220b433f1fD6e254',
      '0x5A285484126D4e1985AC2cE0E1869D6384027727',
      '0xf36a57369362eB1553f24C8ad50873723E6e1173',
    ],
  },
  'RockSolid': {
    methodology: 'Calls totalAssets() on the RockSolid rock.rETH, rock.loopedETH, and rockUSDm vaults to get the total amount of rETH, ETH, and USDC managed by the vaults.',
    start: 1756339201,
    ethereum: [
      '0x936facdf10c8c36294e7b9d28345255539d81bc7',
      '0x7a12D4B719F5aA479eCD60dEfED909fb2A37e428',
      '0xba71097e426983d840569edfa1a01396b56d86ad'
    ],
  },
  'avon': {
    methodology: "TVL is the underlying USDm managed by MegaVault, measured via the ERC4626 totalAssets() value.",
    megaeth: ['0x2eA493384F42d7Ea78564F3EF4C86986eAB4a890'],
  },
  'botanix-stBTC': {
    btnx: ['0xF4586028FFdA7Eca636864F80f8a3f2589E33795'],
  },
  'rho-lp-vault': {
    doublecounted: true,
    ethereum: ['0x4cb280e63251b9ab24a54def74bf5995d82ff398'],
  },
  'shinjo': {
    methodology: "TVL is the total assets deposited in Shinjo prize vaults, measured via the ERC4626 totalAssets() function on each vault.",
    base: [
      '0x9d9a8a51d3f1b2465a9f2d2729405a63fd044a09',
      '0x738b1c666C1ae19adE14a8A73562B655746353B0',
      '0x11332d33da296dE34DDa4D0A37ce3303d80f6b61',
      '0x25d99a29463aa85909687985fb58b4406fca7fe3',
    ],
  },
  'neura-vaults': {
    methodology: 'Counts the total value of USD₮0 deposited in Neura Vaults (aiUSDT). Neura Vaults is an AI-powered yield optimization protocol on Hyper EVM that automatically allocates user deposits to the highest-yielding lending protocols including hyperLend, hypurrFinance, felix using intelligent AI agents. TVL is tracked across both the Safe (treasury) and Silo (deployed funds) addresses.',
    hyperliquid: ['0x69C96a82b8534aae25b43644D5964c6b8F215676'],
  },
  'ltv-protocol': {
    methodology: 'Value of ETH deposited in the LTV Protocol vault on Ethereum',
    start: "2025-11-12",
    ethereum: ['0xa260b049ddD6567E739139404C7554435c456d9E'],
  },
  'steth-exchange': {
    ethereum: ['0xee15D71D8322eA88138c323AddbD0dd123A2dFB2'],
  },
  'twoxswap': {
    methodology: 'TVL is the total USDC deposited in the X2Pool ERC-4626 vault, measured via totalAssets().',
    ethereum: ['0x2a315Fef86916B30905086C85A9cB55E5DCD7ED3']
  },
  'yld': {
    doublecounted: true,
    ethereum: [
      '0xCa960E6DF1150100586c51382f619efCCcF72706',
      '0x8ED5AB1BA2b2E434361858cBD3CA9f374e8b0359', // yscvgCVX, retired (empty since Oct 2026)
      '0x1Fd0A85084fC61c397AC619c4F0bA2350eA1cE9e', // ysCVX
    ],
  },
  'quell': {
    doublecounted: true,
    methodology: "TVL is the total USDC deposited in the Quell ERC4626 RWAVaults, measured via totalAssets(). The protocol launched on Base in 2025 routing into the Steakhouse USDC MetaMorpho vault, then migrated to Arbitrum One in March 2026 where it routes into Spark sUSDC. Historical Base + early Arbitrum vaults are retained for chain TVL history; the live yield route on the current Arbitrum RWAVault is Spark sUSDC.",
    base: ['0xd85A4301706124699CbA8d0b59E5ED635360868b'],
    arbitrum: ['0x25cf6D8BacCFbF66DC0567844182F063b8BD0051', '0x82bDeB9239d33AAE4b8c38C0C0ef3B088b0Fc791'],
  },
  'opportunity': {
    start: '2026-11-27',
    doublecounted: true,
    methodology: 'TVL is the USDG in the Opportunity Arbitrum ERC-4626 fee-wrapper vault, read from totalAssets(). This includes idle USDG and USDG allocated to the Steakhouse USDG Pro vault on Morpho. The allocated portion is also counted by Morpho.',
    arbitrum: ['0x80351B0eF3bE9218889389019cCB865B4e9D1e6C'],
  },
  'zensats': {
    doublecounted: true,
    methodology: "TVL is the total assets held in ZenSats ERC4626 vaults, measured via totalAssets().",
    hallmarks: [
      ['2026-06-13', 'V2 launch — StakeDao Llamaloan Strategy vaults (WBTC/wstETH)'],
    ],
    ethereum: [
      "0x617A6877f0a55D1eF2B64b5861A2bB5Fe6FEB739",
      "0xbaEc8343B610A5ee7Ca2c5b93507AC7def98E2B1",
      "0x7d5281D590Fb0647aDc7d8494a2c8Fb8C2B23cBD",
      "0x18E2F4F2E6565187fce73ECC707579E5F7933f74", // ZenjiWbtcLlamaUsdtStakeDao (V2 - StakeDao Llamaloan Strategy)
      "0x23F189dE34EED95f6303CfF1C77f7676F211Dd2c", // ZenjiWstEthLlamaUsdtStakeDao (V2 - StakeDao Llamaloan Strategy)
    ],
  },
  'loopfi-site': {
    doublecounted: true,
    bsc: ['0xE486C62145ba4Cf83aBc186c60b175b132F41c19'],
    arbitrum: [
      '0x466d5d9f5eff81C894D3B9dfF8E54D9D334c27d5',
      '0x1e9102AbDFEedfDFDA1D250600e9A1271fc6cd6C',
    ],
    avax: [
      '0xD67DBfFa04298ec8a0e8119d1f3170164f8c8E6A',
      '0xdA898Ca31bD7563B7fD308b633631a4B28809DE8',
    ],
  },
  'goevolve': {
    doublecounted: true,
    methodology: "TVL is the total assets deposited into the eUSD vault",
    sei: ['0xf2282e641cd3ceeafd4e24663d409fcb68edc1df']
  },
  'sprinter': {
    doublecounted: true,
    methodology: "TVL reads total hub vault assets (USDC)",
    base: ['0xa593A9bBBc65be342FF610a01e96da2EB8539FF2']
  },
  'arche-money': {
    'ethereum': [
      '0x33ffc177a7278ff84aab314a036bc7b799b7cc15', // arUSD
    ],
  },
  'tulpea': {
    methodology: "Calls totalAssets() on the TulpeaYieldVault (ERC4626 + ERC-7540) on MegaETH, which sums idle USDT0 in the vault plus each registered strategy's (AvonStrategy, RealEstateStrategy) totalAssets(), tracked via totalDebt and updated on processReport().",
    start: '2026-04-09',
    megaeth: ['0xa21eAFee50DA331521B6Ec4Dd33dEd3F9E1bD2Ea']
  },
  'aspe-labs': {
    methodology: "TVL is totalAssets() of the ERC4626 vault, including USDC held in the vault contract, USDC reserved for claimable redemptions, and equity value in the HyperCore agent wallet deployed for grid trading.",
    start: '2026-04-02',
    doublecounted: true,
    hyperliquid: ['0xe67c82f0970D66d8b84dB43F2392E77CE7e4ED75']
  },
  'yfarmer': {
    start: '2026-04-11',
    base: ['0x71c298a6eb10e7958ce25a450a706330a4c946c0']
  },
  'visionboard-vault': {
    timetravel: false,
    hyperliquid: ['0x0a5e236425aca07fd087904F8863CAd554675E06'],
    methodology: 'TVL is calculated from VisionBoard Vault totalAssets() on HyperEVM. Deposits mint VBV vault shares backed by the vault asset, currently USDC.'
  },
  'defimarketplus': {
    arbitrum: ['0x07fF8bCe905CB285220e4D96d8443cfCF141af8b'],
    methodology: 'TVL = SafeUsdVault.totalAssets() (idle USDC + USDC deployed to whitelisted lending strategies, minus unvested locked-profit).'
  },
  'xeno-money': {
    base: ['0xC6Aad7c41c66bDC5E138fbd4180cDd3dB0F4fB3F'],
    methodology: 'TVL is the total ISKe deposited in the sISKe ERC-4626 earn vault, measured via totalAssets().'
  },
  'gremlix': {
    arbitrum: ['0x973Ae12aC9078E9f9B1708C477A9670bB3fB0886','0xd519EF317Be061b310D3caA4565Fa1ef466c36C8'],
    methodology: 'TVL is the sum of total assets across all Gremlix ERC-4626 vaults.'
  },
  'xax': {
    ethereum: ['0xc452B6D5bf3a7712A9AF9F70BF32f37A531ff220'],
    methodology: 'Counts USDT backing the XAUSD ERC-4626 vault.'
  },
  'xax-v2': {
    misrepresentedTokens: true,
    methodology: 'TVL is totalAssets() of the XAUSD ERC-4626 vault: idle USDT plus USDT allocated to an off-chain trading strategy. Strategy funds are not verifiable on-chain.',
    start: '2026-08-21', // V2 deploy block 25802758
    ethereum: ['0xd3dCB074C007DeB82b511E263d15966A05E6ef92'],
  },
  'arcis': {
    base: ['0x00325d9da832b38179ed2f0dabd4062d93e325a7'],
    methodology: 'TVL is calculated as the total USDC held in the ArcisVault contract, including both reserve and deployed capital across yield strategies.'
  },
  'crystalclear': {
    methodology: "TVL is the sum of totalAssets() across all live CrystalClear ERC-4626 vaults on HyperEVM. Each vault holds USDC and trades perpetuals on Hyperliquid via a delegated agent.",
    hyperliquid: [
      '0x231f66c336512e897855420a2788B83e164C6Adf', // Onyx
      '0x1b463561f264114F9D4db6FF9eE2771B33076B13', // Amber
      '0xb44169e66C898FF70029f9CF2fdB9685d7bC99c6', // Ruby
      '0x015A70185a80D8C8c034e3d360E25A14c7FB8cF0', // Moonstone
      '0x1efAE1f600947cA5dc0E87AA18657f36c559A40b', // Emerald
      '0x2D7ACD39B634B50Cd37883FE374E1f430e27Ea50', // Peridot
      '0x6B88f2975B784531DB1159D37CFf9f1629e93fa8', // Sapphire
      '0x89C08a6F468CA5AF65E7D48bC091E5c4025b42C2', // Opal
    ],
  },
  'stashfun': {
    methodology: "TVL is the sum of assets across all stash.fun ERC-4626 vaults on HyperEVM. Each vault holds USDC and trades perpetual futures (stocks, crypto, commodities, forex, indices) on Hyperliquid.",
    hyperliquid: [
      '0x8F6034Fe423f696DB08fB8C536B88D9B9389dE34', // Metals Vault
      '0xfE937fED2219D06e2BAD986933ea96065D8BE177', // Energy Vault
      '0xe626CFC0395719D59dA210270051a9A03C210bdd', // Broad Vault
    ],
  },
  'acre': {
    start: 1757707931,
    doublecounted: true,
    methodology: "TVL is calculated by calling totalAssets() on the acreBTC ERC-4626 vault, which returns the total tBTC backing all acreBTC shares.",
    ethereum: ['0x19531C886339dd28b9923d903F6B235C45396ded'],
  },
  'protectorate': {
    ethereum: ['0xaF53431488E871D103baA0280b6360998F0F9926'],
  },
  'the-722-capital': {
  doublecounted: true,
  methodology: 'TVL is the sum of asset()-denominated totalAssets() reported on-chain by the two public 722 Capital Lagoon vaults on Base.',
  base: [
    '0xfce2064b4221c54651b21c868064a23695e78f09', // 722Capital-ETH
    '0xb09f761cb13baca8ec087ac476647361b6314f98', // 722Capital-USDC
  ],
  hyperliquid: [
    '0x7dD73A986F6188da1bAaf68541FD6EBd455ABd1D', // 722 Capital Hype
  ]
},
  'hlp0': {
    methodology: "TVL is calculated by summing the total assets of the HLP0 vault on Arbitrum. The HLP0 token is a LayerZero OFT, but the underlying assets are held in the Arbitrum vault.",
    arbitrum: ['0x3D75F2BB8aBcDBd1e27443cB5CBCE8A668046C81'],
  },
  'rivera_money': {
    doublecounted: true,
    mantle: [
      '0xfa944c1996efBF9FbFF1a378903F4AD82C172D72',
      '0x945438ef559EFf400429DFb101e57a6299B5ceE2',
      '0xA25d1843eedE1E1D0631b979da605606412e64f7',
      '0xAa81F912D09Fd313Bbc1d5638632aB6bf59aB495',
      '0x0DB2BA00bCcf4F5e20b950bF954CAdF768D158Aa',
      '0x713C1300f82009162cC908dC9D82304A51F05A3E',
      '0xDc63179CC57783493DD8a4Ffd7367DF489Ae93BF',
      '0x5f247B216E46fD86A09dfAB377d9DBe62E9dECDA',
      '0xCbb95e8a63cd37D09c2948A22c12632469fb0BC7',
      '0x907a942ce79ca4Cf063d2e987024dc9E88C5ac98',
      '0xB2b593Ab057e99edbAA33258b5613227F64c80C6',
      '0x38B73D78c45b39B7658635fA753EfBE2d4077A33',
      '0x0ca817970d1Bf8789CCB26aC0a6b69d02b6dF34e',
      '0x16d6e3B2979C61D3fa399Cc7D65EFFaadd46682c',
    ],
    manta: [
      '0x713C1300f82009162cC908dC9D82304A51F05A3E',
      '0x0DB2BA00bCcf4F5e20b950bF954CAdF768D158Aa',
      '0xDc63179CC57783493DD8a4Ffd7367DF489Ae93BF',
      '0x5f247B216E46fD86A09dfAB377d9DBe62E9dECDA',
      '0x45C3BB1a0f0827bF03C089842334B861474e7714',
      '0x241d09eC72809C4C390BC81b81dEF4d1E0e88626',
    ],
    telos: [
      '0x67e07BFfce318ADbA7b08618CBf4B8E271499197',
      '0x70527810CB658FaDBe16845485fC79EC7722c860',
      '0xA0dD02ef78570a4d93b7eE334EA9c593F7A0ebc4',
      '0x4778CAAa0E52F0B58eAF5e947Ae81A0a10cDe707',
    ],
    arbitrum: ['0x8E99B66dE170b53b39D9B54f189a12D7c6AC0cd9'],
    degen: [
      '0xA95417805d18d00844c3C6FB7742577Cd263fE05',
      '0x39dD79E8b1e74E8B514D7e133b3671435Ec3Da42',
      '0xE45F416eE25844281edF2780247E28569303c7Cd',
      '0xB9107C1Ad02bD2E20692499156F99411297d23F5',
      '0x17A6b417249D92A2F3F7a88384c5Aa88D0d95A28',
    ],
    bsquared: [
      '0xBC91a7a0eE37085af193C61747ecE693979Ec0C1',
      '0xD57a87a9101d567C4139247CdF149b1DA4c8604A',
    ],
    polygon: ['0x67e07BFfce318ADbA7b08618CBf4B8E271499197'],
    core: [
      '0xBC91a7a0eE37085af193C61747ecE693979Ec0C1',
      '0x018BeE125A17D456E6dacE22A66E8B9aF3c69449',
    ],
  },
  'primestaking-xyz': {
    xdc: ['0xDc74c0DaED82ae94486DeeF22991d2F54173c734'],
  },
  'y10k-capital': {
    methodology: 'Sum of assets deposited in Y10k Capital vaults. Marked as double counted: risk operations on these vaults are run by RockawayX, and both vaults are already counted under projects/rockawayx (ethereum eY10K, sei PYUSD0).',
    doublecounted: true,
    ethereum: ['0x953972ea0C1703c58F09FB6fD2477Fdcf0FEe074'], // eY10K - also in rockawayx EMBER_VAULTS
    sei: ['0x6137dcfdd3c83fe2922b1cba4105d2e92b327a06'], // PYUSD0 - also in rockawayx sei.morpho
    monad: ['0xA2fa4CeD4E2d448D084f5a15011b3564922119d6'], // AUSD
  },
  'apyee': {
    methodology: "Sum of totalAssets() reported by each Apyee VaultV2 across supported chains — includes idle USDC plus assets currently deployed into whitelisted DeFi lending strategies (Aave V3, Compound V3, Morpho MetaMorpho, Fluid, Venus, Spark).",
    ethereum: ['0xE46aac58214B963125a3A88541e1DBE56c4eD5f7'],
    base: ['0xeA8FB89F44A1fa47E52354D44E7e6D4682C8529a','0x87922c630A980e431fb045A178e53F58d3f07F85'],
    arbitrum: ['0x94f89d1E2825d40627CD2aE24Eba8590F675049C'],
    bsc: ['0x27DB5a2B203D6bd3C9490E8EA4488B968675f5Bf'],
  },
  'ammalgam-vaults': {
    methodology: 'Counts the reported total assets of the Ammalgam USDC and WETH ERC-4626 vaults.',
    doublecounted: true,
    ethereum: [
      '0x8417430a31851ae0a36a854394227c5d86be8fc9', // USDC
      '0xbb211be8664128e30c6adcd5998eca9592be272f', // WETH
    ],
  },
  'aihedge': {
    ethereum: ['0x469201fA49DB171C0F95371533C2D3Ad5aE60400'],
    base: ['0x100F0aC3be2c93c76b2ee1B8cA98d8928cDC0871'],
  },
  'secured-finance-vaults': {
    ethereum: ['0x7a6E3635694952dC00F6bA4d4AD1a7B892028789']
  },
  'atoma': {
    methodology: "TVL is the sum of totalAssets() across both Atoma ERC-4626 vaults on Arbitrum. Deposited USDC is held idle in the vault or deployed as margin/equity on perpetual exchanges (Extended, Nado, Lighter, XYZ) via an operator-controlled trading account; totalAssets is updated on-chain roughly hourly to reflect off-chain venue equity plus idle USDC.",
    start: '2026-05-05',
    arbitrum: [
      '0xCC56410e1a136aF0eCEb7241c6aE394F4d8b581c', // Vault 1 - Extended x Nado
      '0x1C788E14d8e5B446e3F71B5142e2edaBcAB36da1', // Vault 2 - Lighter x XYZ
    ],
  },
  'yieldfy': {
    doublecounted: true,
    methodology: "TVL is the sum of totalAssets() across the Yieldfy ERC-4626 USDG vaults on Robinhood Chain. This counts USDG sitting idle in a vault plus USDG the optimizer has routed into an external venue (Morpho, Steakhouse), which a raw balance check would miss. Marked doublecounted because deployed USDG is also counted by those underlying venues.",
    start: '2026-07-19',
    robinhood: [
      '0x4a32cf41315DA5cDe593C56df35D7beFA40Cc01a', // Beta-1 — live
      '0x8f55eF1cd2B62197742c3E985DB1Cd0f63622e9F', // Beta-0 — retired 2026-07-22, still holds dust
    ],
  },
  'agua': {
    doublecounted: true,
    methodology: 'TVL is the sum of assets deposited into Agua\'s ERC-4626 vault(s), read via totalAssets() (net asset value) and denominated in the underlying asset (USDC). Deposits are allocated into external lending markets (Aave, Morpho, Euler, ...) already tracked by DefiLlama, so this TVL is double-counted.',
    ethereum: ['0xa98b4a70e17e55045cde4972b95bc2e8cec22a0f'],
    monad: ['0x2ABc42250154752273a4560e875c858623F83ecC'],
  },
  'dyield': {
    doublecounted: true,
    methodology: 'Sum of totalAssets() across the three dyield wrapper vaults on Base. Double counted with Morpho.',
    base: [
      '0xc7792360347D5f868bd82F38fDC8D4BA59c986d9', // dyield Prime — d$P
      '0x0463A5e9f71ff654040c3207e47864aeFcd4f609', // dyield High  — d$H
      '0xCeAba2465d51FF0Ce00c9136dA8e7965a2B0aB79', // dyield Ultra — d$U
    ],
  },
  'aumo': {
    doublecounted: true,
    methodology: 'TVL is the total USDT0 under management in the AumoPool ERC-4626 vault on X Layer, read from totalAssets() (idle buffer plus principal deployed across allowlisted venues).',
    xlayer: ['0x8a98A4A868e5FBAc05B9d1dC0742BD008354114F']
  },
  'townsquare-rwa-vaults': {
    methodology: "TVL is the total assets of the rwa vault tokens (trwaUSD, trwaUSDi).",
    ethereum: ["0x3FE52A92DC3F902D53b2139f95CedA8FeDfe1C18", "0xF2ADf2Bc428284ad59376b836b7f27eaA8Ac44ed"],
    base: ["0x27B1E0FC9eeBFcA90d7BDe3958723fa0aB937CFA", "0xFbB5e8B7109252FA1d2B208a96Dfd508BFAb023C"],
    xlayer: ["0x1f5575b690bbb049FC50933A66F52eFA81904978", "0xa7bE6b8F61C392F7e2483F8D2B6efd430EDaF098"],
    robinhood: ["0x5B8dC679EDAE1Ad507c433EF55d5B4bA620F1919", "0x1f5575b690bbb049FC50933A66F52eFA81904978"],
    ink: ["0x1f5575b690bbb049FC50933A66F52eFA81904978"],
    monad: ["0x50AF964d81c18ed885dBf741cDc3366239a3cC10", "0x73F0c2ed71b5c750Cf4900220F901B732EA71Ff0"],
    arbitrum: ["0xa7bE6b8F61C392F7e2483F8D2B6efd430EDaF098"],
    pharos: ["0xa7bE6b8F61C392F7e2483F8D2B6efd430EDaF098"]
  },
  'syntetika': {
    methodology: "TVL is the net asset value of the Syntetika strategy vaults, read on-chain as totalAssets() - the outstanding supply of vault share tokens valued at the independently attested NAV per share - and denominated in the vault deposit asset (cbBTC).",
    doublecounted: true,
    base: ["0x9C2dCDbDB3F0A0F628D1112bBCABD9AE75353df3"]
  },
  'setsuna': {
    methodology: 'TVL is the totalAssets() of the setsUSDC and setsMON vaults: assets supplied to the underlying lending markets plus idle cash held for withdrawals. Those assets are also counted by the lending markets themselves, so the protocol is marked double counted.',
    doublecounted: true,
    start: '2026-10-11',
    monad: [
      '0x0a531817EEFB7b1FFD7c511c0817F58ac343CC67', // setsUSDC
      '0x408A8C85a3e15446885ADCc954575e7a918dFd33', // setsMON (WMON)
    ],
  },
  'fija-finance': {
    start: '2023-10-02',
    doublecounted: true,
    misrepresentedTokens: true,
    methodology: 'TVL is the sum of totalAssets() across fija Finance terminal strategy contracts on Ethereum and Arbitrum. User-facing vaults and intermediate wrapper strategies are excluded because multiple vaults can route into the same terminal strategy. Each strategy is reported in its accounting asset. These assets are deployed into external protocols including Curve, Convex, Aave, GMX, and Morpho, so this TVL is double-counted with those protocols.',
    ethereum: [
      '0x833225309dA2267d637CC05788ad5E3B113e698E',
      '0xCF8EafC3b1d92801238faAdC22D2a7B83FB96C10',
      '0xf0B8904b2C1C122e47a5CCD6898feD7301282beB',
      '0x6155C331Aa73a9872B22871EB6D7516c6Fb52a69',
      '0x13acF63100DAB1935f698B7B08eAa311ce1dCAeA',
      '0x6EF41Dea92e3be6a5F3D5303F5eA0eF62382d2A6',
      '0x49A991e33B80d6c5F727242C778DbFeb606b6259',
    ],
    arbitrum: [
      // '0xea7aaf1713348be6f3556d4b94a44ddff20f9e4b',
      '0x3163a647ff4c819b6286d2dbc8405a124c93eba6',
      '0x645c2712fda24a41ed61064054429e00cb4293bb',
      '0x3b1ef6cca0672bb08df2c817b37dca22a69b005f',
      '0x748c04f19b35e1a7f3e01c5ca4a7cdc0e5652c37',
      '0x187478fcfe9ffd22b1a00d81d59e7b58042ef384',
      '0xb3881520f0ff13ddf910ad91d35d5c0a1c3d7e38',
      '0xadbb6ec1d07b0e9708451fd657e7812327ec6501',
      '0xaa38b9475d7a9ea7a2a2bada7e41d56c5db132b8',
      '0x0eca3aa20cd8179968ed259d579241aa7d56f153',
      '0xaad007b3e4fb25c73fa05b160f756e3ea7f41c40',
      '0x96cf061342bf05a32f7086a3f9837231feec36af',
      '0x87cab1a26f2e9d834be36311dd17619596c4c580',
      '0x0ce1b4a31a5e60ca7fb26658388a54b1cf8f908d',
      '0x864fa4246254ea9136507426022c067eb6ec0f0d',
      '0x4581124613f145d6f3f07e7acfd46eaca97ca205',
      '0x8c2bb72f96df793a361cfd9fdec03e7dc020b59f',
      '0x5b933af326575bf39e00d0dfd272e3ef84fddbee',
      '0x78b01ff3bc9d2393dbfc880e3e50ec6e39c5fd56',
      '0xa43a52c0c7179ccdd52216999b240ca371bfaf18',
      '0x547b8ae8faacbe4077420b0fd94813c58b800462',
      '0xc8b7753b1e6307caec24938b319b3b03f2804579',
      '0xd77e220612f92f493172e23654b502d7f1f6b5c6',
      '0xf1d4847110aff666fd6c870341d3ecefe143838a',
      '0x7d71f0849a180a192dd2014230ce07c6635805b1',
    ],
  },
  'southpole': {
    methodology: "TVL counts the USDC deposited into the SouthPole USDC vault (a standard ERC-4626 vault) on Arbitrum.",
    arbitrum: ['0xeA59d9343FF0d70470DD6709cfCD5Bc735d9aDBC']
  },
  'otomate': {
    start: '2026-03-12',
    doublecounted: true,
    methodology: "Underlying assets in Otomate ERC-4626 vaults on Ink, measured with totalAssets net of accrued protocol fees. Assets are supplied to Tydro and already included in Tydro TVL.",
    ink: ['0x919C57BF59484798Ff2f90018640fd0A08242aC2', '0x2baA4C3f66Fa6f0c2d56242BaAE446a4De878B98', '0xcc7DcF43b17D8EdC437a6e33a6A325C57eba1ED7', '0x59046e5a0cbb5b64981b4668a31ab3a5ed0e7dd0']
  },
  'alphaprimer': {
    doublecounted: true,
    methodology: 'TVL is the USDC held by the AlphaPrimer vault, read via ERC-4626 totalAssets(). Deposits are supplied to Aave V3, Compound V3 or Fluid on Arbitrum, so they are also counted under those protocols.',
    arbitrum: ['0x87Ef5c25203886b1026ad907E7f84fBAABdF1fa9'],
  },
  'ace-pro': {
    start: '2026-09-29',
    methodology: 'Counts LP assets reported by totalAssets() in the Ace.Pro V5 shared liquidity vaults on HyperEVM (HYPE and USDC) and BNB Chain (BNB and USDT). Excludes round escrow, claimable payouts, team and treasury revenue, Lucky Draw prize pools and legacy vaults.',
    hyperliquid: ['0xd39C426bd1a40b5cdB89B8CEb8464C4f78AbB29d', '0xf725Ac947c7B3EF790a3E68e2Ca2Fb48ce4023eD'],
    bsc: ['0xd7553095d498B3997fa50eCc0cCf58A1Be3Fe581', '0x698090dBb3Ff51b0e5663B1A69818163E72813E7']
  },
  'wstdiem': {
    start: '2026-06-11',
    doublecounted: true,
    methodology: 'Counts DIEM in the wstDIEM vault via totalAssets(): idle DIEM plus DIEM the vault has staked on Venice or is unstaking, minus DIEM owed to queued redemptions.',
    base: ['0xe49FA849cB37b0e7A42B2335e333fb99474167ba'],
  },
  'nexus-mutual-rwi-vault': {
    start: '2026-03-16',
    doublecounted: true,
    methodology: 'Counts the USDC value of RWI Vault shares via totalAssets(), which accrues at the on-chain fixed yield rate. Deposits are deployed by the Vault Operator into tokenised onchain and offchain insurance opportunities. Assets are held as Pendle PT-reUSDe, so the same capital is also counted in Re and Pendle TVL.',
    ethereum: ['0xcAFeAA466736ac01e0AC9Ca72644beF348694731'],
    },
  'blueberry-matrix': {
    methodology: 'Counts underlying assets deposited in the Blueberry WFUSE and USDC auto-rebalancing ERC-4626 vaults on Fuse.',
    start: '2026-11-29',
    doublecounted: true,
    fuse: [
      '0xf1227c2419f3535d918B0174b7Df5AbC602d718e', // bbWFUSE
      '0x1d8E8039BB0579AbAD230f4B9Cc05dF8815c8b52', // bbUSDC
    ],
  },
  'asentz': {
    methodology: 'Counts totalAssets() of the Asentz ERC-4626 vault on Base, read on-chain and denominated in its underlying asset (USDC). The vault allocates to Aerodrome Slipstream and Uniswap V3 concentrated-liquidity positions, which are already counted by those DEXs, so it is marked doublecounted.',
    start: '2026-12-03',
    doublecounted: true,
    base: [
      '0x8D8438489ac5E6A94cA23aC2ED9b2e3FEEAFEb8b', // Asentz USDC vault (ERC1967 proxy)
    ],
  },
  // --- custom-abi vaults (migrated 2026-10-22) ---
  'deq': {
    ethereum: { vaults: ['0x3742f3Fcc56B2d46c7B8CA77c23be60Cd43Ca80a'], tokenAbi: 'avail', balanceAbi: 'assets' },
  },
  'electrowizy': {
    polygon: { vaults: ['0x663819aB31cB6204a2A732996549B702DeC38aa9'], tokenAbi: 'address:stakingToken', balanceAbi: 'uint256:totalStaked' },
  },
  'smiliee-gbera': {
    berachain: { vaults: ['0x3f7755117f1fec1981aefb01887240dbf5f2ebce'], tokenAbi: 'wbera', balanceAbi: 'totalAssets' },
  },
  'sapien-vault': {
    methodology: 'TVL is SAPIEN held by the Base ERC-4626 Sapien PoQ Vault, measured on-chain via totalAssets(). Protocol-owned SAPIEN in RewardsController is excluded.',
    start: '2026-04-07',
    base: { vaults: [], stakingVaults: ['0x60Bf63729f688287a450299962b36Cef0aFfaa42'] },
  },
  'hypertokens': {
    methodology: 'TVL is the sum of ERC-4626 totalAssets() across the Ensemble iVOL and VOL vaults on HyperEVM, counted in their underlying USDC. Hyper Tokens (hypertokens.io) is the non-custodial front end for trading these ~6x leveraged BTC exposure tokens.',
    hyperliquid: [
      '0x59A72A4b8D632005112f7D2bc0D035E06bE043D9', // iVOL
      '0xEb22eC1b402dcc4155B9D8d2E1db2f2d229162CC', // VOL
    ],
  },
  'xtrahype-liquidhype': {
    methodology: 'Counts totalAssets() of the Xtrahype liquidHYPE ERC-4626 vault on Elysium, denominated in its underlying kHYPE.',
    doublecounted: true,
    elysium: [
      '0x5B550c1DAd656B688Da2422baBb11470f5f419B0', // liquidHYPE (kHYPE)
    ],
  },
  'kalos-liquid-usdc': {
    // Kalos Liquid USDC (https://www.kalos.fun), a child of Kalos: kylUSDC is an ERC-4626 vault over USDC that keeps a USDC
    // reserve for instant exits and supplies the rest to HyperLend on Elysium (tracked as hyperlend), hence doublecounted
    methodology: "Counts the kylUSDC vault's own totalAssets() on Elysium, in USDC: its idle USDC reserve plus the USDC it has supplied to HyperLend, with HyperLend's interest. The supplied USDC is also counted in HyperLend's TVL.",
    start: '2026-12-18',
    doublecounted: true,
    elysium: [
      '0x5204eF185E92A00a4f070B3EfEcb2aB6d99b7234', // kylUSDC (USDC), deployed in block 27002662
    ],
  },
}

module.exports = buildProtocolExports(configs, erc4626ExportFn)
