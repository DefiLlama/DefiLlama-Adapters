// Sale deployments and accounting: https://github.com/Lean-Client/lean-launch/blob/main/DEPLOY.md
const { getConnection } = require('../helper/solana')
const { PublicKey } = require('@solana/web3.js')

const SOL = 'So11111111111111111111111111111111111111112'
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const TOKEN_PROGRAMS = new Set([
  'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
  'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb',
])

const SALE_PROGRAMS = [
  'FgaGBnR2mw3Yjqifmb78JXBpDXHH2FkxbCxutHBdx44N',
  'Hg6wmthzWZcsZAK2iq4kRSxYxVKLpyCgQGsfhbd3XLgd',
  'C6ajA8V37cYSuDwxaiegExSAZ5CZNghs2ToXQwDLYFsj',
  'GCck9xGUuG2ywejB7KAcP6uxtosDe5rnJKw6vJyS8JaF',
  '9B4bhHEJaPpV1YQNfuR7SrXN3TweugAso1t95wR8TXKH',
  'AAkKydMUJ2yYQ2dp2Tog4rjFzFVUokvDeZCBgZC2XHBM',
  'Dux8qZcmKKnuwZ2Jkvo9Q11Qzm9HLVopgmUzUiqDGX87',
  '72djvBXHUyKVocCWVBXY1FXheruWignF3tUD9NDVyWcV',
  '5yWdcV6zERowB67UScWYwjSuv5UxXunZKccfEgHHuLi9',
  'CcTZirMgNUhuwqC8Z8MjUB1LiW6v7cgrUNym9mGvLuyP',
  'H8dEFBTsKrrSBcxUwi41XUKaMnm4DYvmTsinxtRX6xZe',
  '8KDmVqCoA5XdPvr47KvAuLNkKk5mBjAQ7PCrYRj5aas9',
  '2VVacvTkd2up2KryCvdzcv4PVgnVgqnF3ZFvYukR94Y7',
  '3dpY9YvXzBcJSJyd5WVVZTuGb62JAx8jrzeEXh5gjzsx',
  '8tuBuzJUJmZJoio3ABmb72hK3BqtiVwoVkZbaADjWQZk',
  'DgQE5a31dfH57LTQhQQqRSfbTtoeCdmGPw3cWPXBiQL7',
]

const SALE_SIZE = 744
const SALE_MAGIC = 'DmBj7UCX2BA' // "LLAUNCH1" in base58

const readPubkey = (data, offset) => new PublicKey(data.subarray(offset, offset + 32)).toBase58()
const readU64 = (data, offset) => data.readBigUInt64LE(offset)
const minBigInt = (a, b) => (a < b ? a : b)

async function tvl(api) {
  const connection = getConnection()
  let minContextSlot = 0
  const seenVaults = new Set()

  const readSnapshot = async (keys) => {
    const { context, value } = await connection.getMultipleAccountsInfoAndContext(keys, {
      commitment: 'finalized',
      minContextSlot,
    })
    if (value.length !== keys.length || !Number.isSafeInteger(context.slot) || context.slot < minContextSlot) {
      throw Error('Incomplete Lean Launch snapshot')
    }
    minContextSlot = context.slot
    return value
  }

  for (const program of SALE_PROGRAMS) {
    const saleRows = await connection.getProgramAccounts(new PublicKey(program), {
      commitment: 'finalized',
      minContextSlot,
      filters: [{ dataSize: SALE_SIZE }, { memcmp: { offset: 0, bytes: SALE_MAGIC } }],
    })

    for (let n = 0; n < saleRows.length; n += 48) {
      const keys = saleRows.slice(n, n + 48).flatMap(({ pubkey, account: { data } }) =>
        data[9] === 1 ? [pubkey, new PublicKey(readPubkey(data, 80))] : [pubkey]
      )
      const snapshot = await readSnapshot(keys)

      for (let i = 0; i < snapshot.length; i++) {
        const record = snapshot[i]
        const data = record?.data
        if (
          !data ||
          String(record.owner) !== program ||
          data.length !== SALE_SIZE ||
          data.toString('ascii', 0, 8) !== 'LLAUNCH1' ||
          data[9] > 1 ||
          ![1, 2, 3].includes(data[11])
        ) {
          throw Error('Unknown Lean Launch sale')
        }

        const isUsdc = data[9] === 1
        const quoteAccount = isUsdc ? snapshot[++i] : null
        if (isUsdc && keys[i]?.toBase58() !== readPubkey(data, 80)) {
          throw Error('Changed Lean Launch quote vault')
        }

        if (!readU64(data, 264)) continue
        const owed = readU64(data, 256) - readU64(data, 272) - readU64(data, 288)
        if (owed < 0n) throw Error('Invalid quote liability')
        if (!owed) continue

        if (isUsdc) {
          const vault = readPubkey(data, 80)
          if (seenVaults.has(vault)) throw Error('Duplicate Lean Launch vault')
          seenVaults.add(vault)
          if (
            !quoteAccount ||
            !TOKEN_PROGRAMS.has(quoteAccount.owner.toBase58()) ||
            quoteAccount.data.length < 165 ||
            readPubkey(quoteAccount.data, 0) !== USDC
          ) {
            throw Error('Mismatched Lean Launch quote vault')
          }
          const held = readU64(quoteAccount.data, 64)
          api.add(USDC, minBigInt(held, owed).toString())
        } else {
          if (!Number.isSafeInteger(record.lamports)) throw Error('Unsafe lamport balance')
          const balance = BigInt(record.lamports) - readU64(data, 312)
          if (balance < 0n) throw Error('Invalid launch rent')
          api.add(SOL, minBigInt(balance, owed).toString())
        }
      }
    }
  }
}

module.exports = {
  timetravel: false,
  methodology:
    'Unsettled Fair Launch SOL and USDC escrow held across Lean Launch sale programs, including outstanding refunds. Rent, accepted/settled proceeds, refunds already paid, and closed-receipt dust are excluded.',
  solana: { tvl },
}
