const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokensExport } = require('../helper/chain/ton')
const { sumTokens2 } = require('../helper/solana')

// One entry per live pool. A vault is the pool contract; its TVL is whatever
// assets sit inside it, so a new pool is a new address here and nothing else.
const VAULTS = {
  base: [
    '0xbdE9A67503AbF98cE4ac27383fD73487A2e00158', // MSFT
    '0x2D5cf1c6337443AAAa349119A2FAA9e719f566E3', // NVDA
  ],
  arbitrum: [
    '0xE078943a7C021b5d9ADCD94F2bC3A52C8fa26FE6', // WETH
  ],
  hyperliquid: [
    '0xa71B73207fB0B76d37413E7F3420AeFAaf22b264', // HLP
  ],
  monad: [
    '0x80669f196620597AC5740416CB85754761Ccb786', // aprMON
  ],
  robinhood: [
    '0xa639fB9C115E0C7f71119137e69080B6472526F9', // SPY
  ],
}

// Solana: each pool's `asset_vault` holds the base asset. Reading the token
// account directly works for both the JitoSOL pool and the Project Ø USDC pool,
// and doesn't depend on our own program being readable.
const SOLANA_ASSET_VAULTS = [
  '7MDgSsLp6p537TBRgsFnjN3rcXxxYnekmLqTbYwrwJwq', // USDC pool (Project Ø)
]

const navTvl = (vaults) => async (api) => {
  const navs = await api.multiCall({ abi: 'uint256:nav', calls: vaults, permitFailure: true, excludeFailed: true })
  navs.forEach((nav) => api.addUSDValue(Number(nav) / 1e18))
}

// Solana token accounts are passed as owners; the helper reads the mint of each
// and sums the balances, so USDC counts as USDC without us naming the mint.
// `api` must be forwarded: without it the helper skips the historical branch
// and a request for a past timestamp would receive today's balance.
const solanaTvl = (api) =>
  sumTokens2({ api, tokenAccounts: SOLANA_ASSET_VAULTS })

module.exports = {
  methodology:
    'TVL is the net asset value locked in each Resu pool. On EVM chains the ' +
    "pool's OracleVault.nav() returns its value in USD (read from Chainlink / " +
    'HyperCore oracles); on TON it is the base jetton (tsTON, tsUSDe) held by ' +
    'each pool; on Solana it is the base asset in each pool\'s asset vault ' +
    '(USDC for the Project Ø pool).',
  base: { tvl: navTvl(VAULTS.base) },
  arbitrum: { tvl: navTvl(VAULTS.arbitrum) },
  hyperliquid: { tvl: navTvl(VAULTS.hyperliquid) },
  monad: { tvl: navTvl(VAULTS.monad) },
  robinhood: { tvl: navTvl(VAULTS.robinhood) },
  solana: { tvl: solanaTvl },
  ton: {
    tvl: sumTokensExport({
      owners: [
        'EQCYM6Xhwy-xbfzJtkUrKVjPH2iSjJzkyeq2l9lWFXaqOMTa', // tsTON pool
        'EQC-EijLoFEAy-pMuvxjlRtQ4yqmKO62ZnptY0J3VvAgVwdE', // tsUSDe pool
      ],
      tokens: [ADDRESSES.ton.tsTON, ADDRESSES.ton.tsUSDe],
      onlyWhitelistedTokens: true,
    }),
  },
}