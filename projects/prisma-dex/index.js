const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokensExport } = require('../helper/unwrapLPs')

const PRISMA_CONTRACTS = [
  '0x78e164fd1cA32f766f2AC7d1519513791Ecd84bf', // PrismaLLPVault (PLP)
  '0x62e663DE94998c979a8De5CC002cDE24DE1e209E', // PrismaZKLedger
  '0xC5a12dE8DdcB86D2E99c2747c7d65b34Dd9eB22C', // PrismaP2PEscrow
]

module.exports = {
  methodology:
    'Counts Native USDC and ETH locked across the verified PRISMA DEX smart contracts on Arbitrum One (PrismaLLPVault, PrismaZKLedger, and PrismaP2PEscrow).',
  arbitrum: {
    tvl: sumTokensExport({
      owners: PRISMA_CONTRACTS,
      tokens: [ADDRESSES.arbitrum.USDC_CIRCLE, ADDRESSES.null],
    }),
  },
}
