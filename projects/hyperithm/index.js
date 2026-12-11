const { getCuratorExport } = require("../helper/curators");
const ADDRESSES = require("../helper/coreAssets.json");
const { getTvl: getNtVaultTvl } = require("../neutral-trade/utils/ntVaults");

// Hyperithm strategies onboarded on the Neutral Trade platform (Solana)
const neutralVaults = [
  // Hyperithm Cross-Exchange Arb (vaultId 71)
  { address: '2bPiNfGc7exUcGkvV5nbsSkuNH3inFU18kgNEkB8fiaT', token: ADDRESSES.solana.USDC },
];

const vaultConfigs = {
  methodology: 'Count all assets are deposited in all vaults curated by Hyperithm.',
  blockchains: {
    ethereum: {
      morphoVaultOwners: [
        '0xC56EA16EA06B0a6A7b3B03B2f48751e549bE40fD',
        '0x16fa314141C76D4a0675f5e8e3CCBE4E0fA22C7c'
      ],
      excludedVaults: ['0xAbe418cc8c06D265E4EB009C02eA4B265eCA7240', '0x7F876BF31089A8D13ccF8F1158Ef7bFecA2dDF94'], // Saturn USDC vault, counted under saturn-protocol
      euler: [
        '0x3cd3718f8f047aA32F775E2cb4245A164E1C99fB',
      ],
      midasTokens: [
        '0x9b5528528656DBC094765E2abB79F293c21191B9', // mHYPER
        '0x5a42864b14C0C8241EF5ab62Dae975b163a2E0C1', // mHyperETH
        '0xC8495EAFf71D3A563b906295fCF2f685b1783085', // mHyperBTC
        '0xee53eE4c6532cF81B63EA49bE4bbDB0c2aB398be', // mArb
        '0xF44bCadd42f1Dace4e2E52Fe3bdA082148bcBFD3', // mArbBTC
        '0x6D8a6E97446D858a1D1564BBDB4638429015DBe8', // mArbETH
      ],
    },
    arbitrum: {
      morphoVaultOwners: [
        '0xC56EA16EA06B0a6A7b3B03B2f48751e549bE40fD',
      ],
    },
    hyperliquid: {
      morphoVaultOwners: [
        '0x51afd54ff95c77A15E40E83DB020908f33557c97',
      ],
    },
    plasma: {
      erc4626: [
        '0xb74760fd26400030620027dd29d19d74d514700e' // Gearbox Hyperithm USDT0
      ],
      midasTokens: [
        '0xb31BeA5c2a43f942a3800558B1aa25978da75F8a', // mHYPER
      ],
    },
    xrplevm: {
      midasTokens: [
        '0x06e0B0F1A644Bb9881f675Ef266CeC15a63a3d47', // mXRP
      ],
    },
    bsc: {
      midasTokens: [
        '0xc8739fbBd54C587a2ad43b50CbcC30ae34FE9e34', // mXRP
      ],
    },
    monad: {
      morphoVaultOwners: [
        '0xC56EA16EA06B0a6A7b3B03B2f48751e549bE40fD',
        '0x9B97783B747c51b39c3d320050dc9C512868dAa8'
      ],
      excludedVaults: ['0x75753e494e5e374C52E1d84fc04EB14B10F2C079'], // Saturn USDC vault, counted under saturn-protocol
      eulerVaultOwners: [
        '0x594c5eE5a326295FF6212C31BB3311747D3bD562',
      ],
      midasTokens: [
        '0xd90F6bFEd23fFDE40106FC4498DD2e9EDB95E4e7', // mHYPER
      ],
      // aHyperBTC/aHYPER looping vaults excluded: their NAV is aHyperBTC/aHYPER shares already counted here
      accountableVaults: [
        '0xC6De1DC0B59682bE906E5BcA14E385E74EE88168', // Hyperithm Delta Neutral cbBTC (aHyperBTC)
        '0x7Cd231120a60F500887444a9bAF5e1BD753A5e59', // Hyperithm Delta Neutral USD (aHYPER)
        '0x1a5b77cEf5e4B6F806aEac6f6eA9213a617dc7E3', // Saturn PT-USDat Loop Vault (aPTUSDat)
      ],
    },
    katana: {
      morphoVaultOwners: [
        '0x9B97783B747c51b39c3d320050dc9C512868dAa8',
        '0xC56EA16EA06B0a6A7b3B03B2f48751e549bE40fD'
      ]
    },
    stable: {
      morphoVaultOwners: [
        "0x9B97783B747c51b39c3d320050dc9C512868dAa8"
      ]
    }
  }
};

const adapterExport = getCuratorExport(vaultConfigs);

adapterExport.solana = {
  tvl: async (api) => {
    for (const vault of neutralVaults) {
      const bal = await getNtVaultTvl(vault.address);
      api.add(vault.token, bal);
    }
  }
};

module.exports = adapterExport;
