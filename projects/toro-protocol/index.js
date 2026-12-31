const { createHash } = require('crypto')
const { PublicKey } = require('@solana/web3.js')
const { getConnection, getSolBalanceFromStakePool, sumTokens2 } = require('../helper/solana')

const PROGRAM_IDS = [
  'toroWtvp7DNVwSBp3RiYf3g8yydrmRUgmmvfHkwBbqG',
  '62sN5ruWpmEssLxmfwgvEPpsE9oAcUAhJgtWeDdNahHP',
].map((id) => new PublicKey(id))

const FLAGSHIP_MINT = 'Gmd2K22WVRjhMH7eFfAWNa2y782zKSgHcgd8Gd457Mzt'
const FLAGSHIP_STAKE_POOL = '3X1zrKG6mkWPrbKNuBckNEwUKeQkEB3FEcbSAUdzzAfp'
const STAKE_POOL_PROGRAMS = new Set([
  'SP12tWFxD9oJsVWNavTTBZvMbA6gkAmxtVgxdqvyvhY',
  'SPoo1Ku8WFXoNDMHPsrGSTSG1Y47rzgn41SLUNakuHy',
  'SPMBzsVUuoHA4Jm6KunbsotaahvVikZs1JyTW6iJvbn',
])

const discFilter = (name) => ({
  memcmp: {
    offset: 0,
    bytes: createHash('sha256').update(`account:${name}`).digest().subarray(0, 8).toString('base64'),
    encoding: 'base64',
  },
})
const toKey = (data, offset) => new PublicKey(data.subarray(offset, offset + 32)).toString()

async function tvl(api) {
  const connection = getConnection()
  const protocolMints = new Set([FLAGSHIP_MINT])
  const stakePools = new Set()
  const wraps = []

  for (const programId of PROGRAM_IDS) {
    const lstAccounts = await connection.getProgramAccounts(programId, {
      filters: [discFilter('LaunchedLst'), { dataSize: 1616 }],
    })
    for (const { account: { data } } of lstAccounts) {
      protocolMints.add(toKey(data, 8))
      const stakePool = toKey(data, 40)
      if (stakePool !== FLAGSHIP_STAKE_POOL && STAKE_POOL_PROGRAMS.has(toKey(data, 72))) {
        stakePools.add(stakePool)
      }
    }

    const wrapAccounts = await connection.getProgramAccounts(programId, {
      filters: [discFilter('WrapVault'), { dataSize: 1744 }],
    })
    for (const { account: { data } } of wrapAccounts) {
      const unwrappedMint = toKey(data, 8)
      const wrappedMint = toKey(data, 72)
      protocolMints.add(wrappedMint)
      wraps.push({ unwrappedMint, escrow: toKey(data, 104) })
    }
  }

  for (const pool of stakePools) {
    await getSolBalanceFromStakePool(pool, api)
  }

  const tokenAccounts = [...new Set(
    wraps.filter((w) => !protocolMints.has(w.unwrappedMint)).map((w) => w.escrow)
  )]
  if (tokenAccounts.length) await sumTokens2({ api, tokenAccounts })
  return api.getBalances()
}

module.exports = {
  timetravel: false,
  methodology: 'TVL is discovered from live program accounts. Every LaunchedLst contributes the SOL in its Sanctum/SPL stake pool (excluding the flagship toroSOL pool listed separately). Every WrapVault contributes its escrow balance of the unwrapped mint when that mint is not protocol-issued, avoiding double counting on recursive or toroSOL wraps.',
  start: '2026-12-01',
  solana: { tvl },
}