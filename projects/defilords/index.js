const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokens2, PANCAKE_NFT_ADDRESS } = require('../helper/unwrapLPs')

const config = {
    arbitrum: {
        vaults: [
            '0x7d38Efeea2e5B16163e54CFf5564c73eBF852d12', // dlSTABLE  — Aave v3 USDC (audit-fixed)
            '0xfC05B8b787c952839134a4A45E92992dBD75DF2c', // dlNEUTRAL — Morpho Gauntlet USDC Core
            '0x73fc59c56Aa57da86a17c26d1fcc0846735AFd92', // dlGROWTH  — UniV3 USDC/WETH 0.05%
            '0x065f6d9A64d6703ABb036518f1Be60b01FD18dF4', // dlFLOW Balanced — UniV3 USDC/WETH 0.05%
            '0x401Cd98DD8457452a4EB09fD398211Cf2d2E503e', // dlFLOW Hybrid V2 — Phase 2 (live)
            '0xc997E2771e22f66f47EE98DDa55434410298cCDb', // dlFLOW Hybrid V1 — retired, still holds user funds
        ],
        lpVaults: [
            '0x333309cf4A411Ee561BA739942776e03DA597018' // dlSTABLE mainnet — Aave + Morpho + Ethena
        ]
    },
    ethereum: {
        vaults: [
            '0x79a3C841Ec0A1365dd41B17b4d171a5027e81850', 
        ]
    }
}

async function tvl(api) {
    const cfg = config[api.chain]
    await api.erc4626Sum({ calls: cfg.vaults, isOG4626: true })

    if (cfg.lpVaults) await sumTokens2({api, owners: cfg.lpVaults, resolveUniV3: true})
}

// Earn vaults (dlSTOCKLP). Each customer position is a PancakeSwap V3 stock/USDT NFT owned by the vault contract itself.
// Tokens waiting to be added to a position sit in the vault as plain stock and USDT balances.
const bscEarnVaults = [
    '0xB0E4F72248Ef9CA3aC4a7f84BE64D8C19b97ED0c', // TSLAB/USDT 0.25%
    '0xB60248442cecd45Bbf6B4600bce20A95A989Ab7e', // QQQB/USDT 0.05%
    '0xeF0ab52242B2c6bd350B714c8FF91052A19F74D3', // NVDAB/USDT 0.25%
]

async function bscTvl(api) {
    const usdt = ADDRESSES.bsc.USDT
    const stocks = await api.multiCall({ abi: 'address:stock', calls: bscEarnVaults })
    await sumTokens2({
        api,
        owners: bscEarnVaults,
        ownerTokens: bscEarnVaults.map((vault, i) => [[usdt, stocks[i]], vault]),
        resolveUniV3: true,
        uniV3ExtraConfig: { nftAddress: PANCAKE_NFT_ADDRESS },
        uniV3WhitelistedTokens: [usdt, ...stocks],
    })
}

module.exports = {
  doublecounted: true,
  methodology: 'TVL counts totalAssets reported by all live DefiLords ERC4626 vaults and the underlying from UniV3 positions held by LPVault. On BNB Chain it counts the stock tokens and USDT in the PancakeSwap V3 positions held by the Earn vaults, plus the stock tokens and USDT held directly by those vaults.',
  arbitrum: { tvl },
  ethereum: { tvl },
  bsc: { tvl: bscTvl },
};
