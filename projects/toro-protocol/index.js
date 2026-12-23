const { createHash } = require('crypto')
const { PublicKey } = require('@solana/web3.js')
const {
  getConnection,
  getMultipleAccounts,
  getSolBalanceFromStakePool,
  sumTokens2,
} = require('../helper/solana')

// Named source program (declare_id in staccDOTsol/toro-protocol). Residual launch,
// wrap, and pair accounts remain owned by this id after the program account closed.
const NAMED_PROGRAM_ID = new PublicKey('toroWtvp7DNVwSBp3RiYf3g8yydrmRUgmmvfHkwBbqG')
// Live successor that currently accepts new mainnet launches of the same layouts.
const LIVE_PROGRAM_ID = new PublicKey('62sN5ruWpmEssLxmfwgvEPpsE9oAcUAhJgtWeDdNahHP')
const PROGRAM_IDS = [NAMED_PROGRAM_ID, LIVE_PROGRAM_ID]

// Flagship toroSOL stake pool is already listed as DefiLlama protocol 9733.
const FLAGSHIP_MINT = 'Gmd2K22WVRjhMH7eFfAWNa2y782zKSgHcgd8Gd457Mzt'
const FLAGSHIP_STAKE_POOL = '3X1zrKG6mkWPrbKNuBckNEwUKeQkEB3FEcbSAUdzzAfp'

const STAKE_POOL_PROGRAMS = new Set([
  'SP12tWFxD9oJsVWNavTTBZvMbA6gkAmxtVgxdqvyvhY',
  'SPoo1Ku8WFXoNDMHPsrGSTSG1Y47rzgn41SLUNakuHy',
  'SPMBzsVUuoHA4Jm6KunbsotaahvVikZs1JyTW6iJvbn',
])

const LAUNCHED_LST_SIZE = 1616
const WRAP_VAULT_SIZE = 1744
const PROTOCOL_CONFIG_SIZE = 1440
const LAUNCHED_LST_SEED = Buffer.from('launched-lst')
const WRAP_VAULT_SEED = Buffer.from('wrap-vault')
const PROTOCOL_CONFIG_SEED = Buffer.from('protocol-config')

const discriminator = (name) => createHash('sha256').update(`account:${name}`).digest().subarray(0, 8)
const LAUNCHED_LST_DISC = discriminator('LaunchedLst')
const WRAP_VAULT_DISC = discriminator('WrapVault')
const PROTOCOL_CONFIG_DISC = discriminator('ProtocolConfig')

const byDiscriminator = (disc) => ({
  memcmp: { offset: 0, bytes: disc.toString('base64'), encoding: 'base64' },
})

function toKey(data, offset) {
  return new PublicKey(data.subarray(offset, offset + 32)).toString()
}

function hasDiscriminator(data, disc) {
  return data.length >= 8 && disc.equals(data.subarray(0, 8))
}

function pdaEquals(seeds, programId, address) {
  const [pda] = PublicKey.findProgramAddressSync(seeds, programId)
  return pda.equals(address)
}

function vaultIdSeed(data) {
  const buf = Buffer.alloc(8)
  buf.writeBigUInt64LE(data.readBigUInt64LE(296))
  return buf
}

async function discoverProgram(connection, programId) {
  const [lstAccounts, wrapAccounts, configAccounts] = await Promise.all([
    connection.getProgramAccounts(programId, {
      filters: [byDiscriminator(LAUNCHED_LST_DISC), { dataSize: LAUNCHED_LST_SIZE }],
    }),
    connection.getProgramAccounts(programId, {
      filters: [byDiscriminator(WRAP_VAULT_DISC), { dataSize: WRAP_VAULT_SIZE }],
    }),
    connection.getProgramAccounts(programId, {
      filters: [byDiscriminator(PROTOCOL_CONFIG_DISC), { dataSize: PROTOCOL_CONFIG_SIZE }],
    }),
  ])

  const launched = []
  for (const { pubkey, account } of lstAccounts) {
    const data = account.data
    if (!hasDiscriminator(data, LAUNCHED_LST_DISC) || data.length !== LAUNCHED_LST_SIZE) continue
    const mint = toKey(data, 8)
    const stakePool = toKey(data, 40)
    const stakePoolProgram = toKey(data, 72)
    if (!pdaEquals([LAUNCHED_LST_SEED, new PublicKey(mint).toBuffer()], programId, pubkey)) continue
    launched.push({ mint, stakePool, stakePoolProgram, programId: programId.toString() })
  }

  const wraps = []
  for (const { pubkey, account } of wrapAccounts) {
    const data = account.data
    if (!hasDiscriminator(data, WRAP_VAULT_DISC) || data.length !== WRAP_VAULT_SIZE) continue
    const unwrappedMint = toKey(data, 8)
    const wrappedMint = toKey(data, 72)
    const escrow = toKey(data, 104)
    const treasury = toKey(data, 168)
    if (!pdaEquals(
      [WRAP_VAULT_SEED, new PublicKey(unwrappedMint).toBuffer(), vaultIdSeed(data)],
      programId,
      pubkey,
    )) continue
    wraps.push({
      vault: pubkey.toString(),
      unwrappedMint,
      wrappedMint,
      escrow,
      treasury,
      programId: programId.toString(),
    })
  }

  let flagshipMint = FLAGSHIP_MINT
  for (const { pubkey, account } of configAccounts) {
    const data = account.data
    if (!hasDiscriminator(data, PROTOCOL_CONFIG_DISC) || data.length !== PROTOCOL_CONFIG_SIZE) continue
    const [expected] = PublicKey.findProgramAddressSync([PROTOCOL_CONFIG_SEED], programId)
    if (!expected.equals(pubkey)) continue
    flagshipMint = toKey(data, 8)
  }

  return { launched, wraps, flagshipMint }
}

async function tvl(api) {
  const connection = getConnection()
  const discovered = await Promise.all(PROGRAM_IDS.map((id) => discoverProgram(connection, id)))

  const launched = discovered.flatMap((row) => row.launched)
  const wraps = discovered.flatMap((row) => row.wraps)
  const protocolMints = new Set([FLAGSHIP_MINT, ...discovered.map((row) => row.flagshipMint)])
  launched.forEach((row) => protocolMints.add(row.mint))
  wraps.forEach((row) => protocolMints.add(row.wrappedMint))

  const stakePools = [...new Set(
    launched
      .filter((row) => row.stakePool !== FLAGSHIP_STAKE_POOL && STAKE_POOL_PROGRAMS.has(row.stakePoolProgram))
      .map((row) => row.stakePool),
  )]
  const stakeInfos = await getMultipleAccounts(stakePools, { api })
  const launchedByPool = Object.fromEntries(launched.map((row) => [row.stakePool, row]))

  for (let i = 0; i < stakePools.length; i++) {
    const info = stakeInfos[i]
    const launch = launchedByPool[stakePools[i]]
    if (!info || !launch) continue
    if (!STAKE_POOL_PROGRAMS.has(info.owner.toString())) continue
    if (info.data.length < 282 || info.data[0] !== 1) continue
    if (toKey(info.data, 162) !== launch.mint) continue
    await getSolBalanceFromStakePool(stakePools[i], api)
  }

  const externalWraps = wraps.filter((row) => !protocolMints.has(row.unwrappedMint))
  const tokenAccounts = [...new Set(externalWraps.flatMap((row) => [row.escrow, row.treasury]))]
  if (tokenAccounts.length) {
    const tokenInfos = await getMultipleAccounts(tokenAccounts, { api })
    const expectedMint = {}
    externalWraps.forEach((row) => {
      expectedMint[row.escrow] = row.unwrappedMint
      expectedMint[row.treasury] = row.unwrappedMint
    })
    const verified = tokenAccounts.filter((address, i) => {
      const info = tokenInfos[i]
      if (!info || info.data.length < 72) return false
      return toKey(info.data, 0) === expectedMint[address]
    })
    if (verified.length) await sumTokens2({ api, tokenAccounts: verified, allowError: true })
  }

  return api.getBalances()
}

module.exports = {
  timetravel: false,
  methodology: 'TVL is discovered from live program accounts, not a mint allowlist. Every LaunchedLst PDA contributes the SOL in its Sanctum/SPL stake pool, except the flagship toroSOL pool already listed as protocol 9733. Every WrapVault PDA contributes escrow and treasury balances of the unwrapped mint when that mint is not itself a protocol-issued token, so recursive wraps and toroSOL wraps are not double counted. Managed-pair Orca LP reserves are excluded because those pools are already counted by the DEX. Future launches and wraps on the named program or its live successor are included automatically.',
  start: '2026-12-01',
  solana: { tvl },
}
