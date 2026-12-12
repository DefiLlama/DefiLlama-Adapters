const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokensExport } = require('../helper/chain/ton')
const { sumTokens2, getConnection } = require('../helper/solana')
const { PublicKey } = require('@solana/web3.js')

// One entry per live pool. A vault is the pool contract; its TVL is whatever
// assets sit inside it, so a new pool is a new address here and nothing else.
//
// Only pools that currently hold funds are listed. The remaining deployments
// (Base MSFT, Arbitrum WETH, HyperEVM HLP, Monad aprMON, Robinhood SPY, TON
// tsUSDe and the Solana JitoSOL pool) are added in a follow-up once funded.
const VAULTS = {
  base: [
    '0x2D5cf1c6337443AAAa349119A2FAA9e719f566E3', // NVDA
  ],
}

const navTvl = (vaults) => async (api) => {
  const navs = await api.multiCall({ abi: 'uint256:nav', calls: vaults, permitFailure: true, excludeFailed: true })
  navs.forEach((nav) => api.addUSDValue(Number(nav) / 1e18))
}

// --- Solana: Project Ø USDC pool -------------------------------------------
// The pool keeps USDC in `assetVault` while idle and lends the rest into a
// marginfi bank. Reading the token account alone returns zero, so the lent
// position (shares * bank asset_share_value) is added separately.

const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'

const P0 = {
  vault: 'DXhN8NjkDHDsvhndFDeCrT5C5pj1atQoQGNaKRSm7nHi',
  assetVault: '7MDgSsLp6p537TBRgsFnjN3rcXxxYnekmLqTbYwrwJwq',
  marginfiProgram: 'MFv2hWf31Z9kbCa1snEPYctwafyhdvnV7FZnsebVacA',
  bank: '2s37akK2eyBbp8DZgCm7RtsaEz8eJP3Nxd4urLHQv7yB',
}

// marginfi v2 account / bank layout (verified against the live mainnet accounts).
const I80F48_SHIFT = 96n
const ACCOUNT_BALANCES_OFF = 8 + 64 // discriminator, group, authority
const BALANCE_SIZE = 104
const BALANCE_ACTIVE_OFF = 0
const BALANCE_BANK_OFF = 1
const BALANCE_ASSET_SHARES_OFF = 40
const MAX_BALANCES = 16
const BANK_GROUP_OFF = 8 + 33
const BANK_ASSET_SHARE_VALUE_OFF = 8 + 72

const readI128LE = (buf, off) => {
  let value = 0n
  for (let i = 15; i >= 0; i--) value = (value << 8n) | BigInt(buf[off + i])
  return value >= 1n << 127n ? value - (1n << 128n) : value
}

// The pool's marginfi account is a PDA of the vault under the marginfi program.
const findMarginfiAccount = (group, vault) =>
  PublicKey.findProgramAddressSync(
    [Buffer.from('marginfi_account'), group, new PublicKey(vault).toBuffer(), Buffer.alloc(2), Buffer.alloc(2)],
    new PublicKey(P0.marginfiProgram),
  )[0]

// USDC lent to the bank, in base units (6 decimals).
const p0LentPosition = async () => {
  const connection = getConnection()
  const bankInfo = await connection.getAccountInfo(new PublicKey(P0.bank))
  if (!bankInfo) return 0n
  const bank = bankInfo.data
  const group = bank.slice(BANK_GROUP_OFF, BANK_GROUP_OFF + 32)
  const marginfiAccount = findMarginfiAccount(group, P0.vault)
  const accountInfo = await connection.getAccountInfo(marginfiAccount)
  if (!accountInfo) return 0n
  const account = accountInfo.data
  const bankKey = new PublicKey(P0.bank).toBuffer()
  const shareValue = readI128LE(bank, BANK_ASSET_SHARE_VALUE_OFF)

  let shares = 0n
  for (let i = 0; i < MAX_BALANCES; i++) {
    const base = ACCOUNT_BALANCES_OFF + i * BALANCE_SIZE
    if (account[base + BALANCE_ACTIVE_OFF] !== 1) continue
    if (!account.slice(base + BALANCE_BANK_OFF, base + BALANCE_BANK_OFF + 32).equals(bankKey)) continue
    shares += readI128LE(account, base + BALANCE_ASSET_SHARES_OFF)
  }
  if (shares === 0n) return 0n
  return (shares * shareValue) >> I80F48_SHIFT
}

// `api` must be forwarded: without it the helper skips the historical branch
// and a request for a past timestamp would receive today's balance.
const solanaTvl = async (api) => {
  await sumTokens2({ api, tokenAccounts: [P0.assetVault] })
  const lent = await p0LentPosition()
  if (lent > 0n) api.add(USDC_MINT, Number(lent))
}

module.exports = {
  methodology:
    'TVL is the net asset value locked in each Resu pool. On EVM chains the ' +
    "pool's OracleVault.nav() returns its value in USD (read from Chainlink / " +
    'HyperCore oracles); on TON it is the tsTON held by the pool; on Solana it ' +
    "is the USDC of the Project Ø pool, counting both the tokens in the pool's " +
    'asset vault and the position lent to marginfi.',
  base: { tvl: navTvl(VAULTS.base) },
  solana: { tvl: solanaTvl },
  ton: {
    tvl: sumTokensExport({
      owners: [
        'EQCYM6Xhwy-xbfzJtkUrKVjPH2iSjJzkyeq2l9lWFXaqOMTa', // tsTON pool
      ],
      tokens: [ADDRESSES.ton.tsTON],
      onlyWhitelistedTokens: true,
    }),
  },
}
