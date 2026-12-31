// Sale deployments and accounting: https://github.com/Lean-Client/lean-launch/blob/main/DEPLOY.md
// Current program IDs: https://github.com/Lean-Client/lean-amm/blob/9acd7232eea050263329b9b3f7309263ff983bee/web/src/presaleWire.js
const { getConnection } = require('../helper/solana')
const { PublicKey } = require('@solana/web3.js')

const SOL = 'So11111111111111111111111111111111111111112'
const NATIVE_2022 = '9pan9bMn5HatX4EJdBwg9VgCa7Uz5HL8N1m5D3NdXejP'
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'
const EXTENDED_QUOTE = '3c9LT6hB32ddjXBZTsYM5rRKK2A3s7YCTCz8VtDYYtKU'

// These token-only releases store the quote vault in the sale, not a fixed mint.
const CUSTOM_QUOTE_VENUES = new Map([
  ['5XiJXq8mK4BEfEwg5RwFi2TgbA1XSAMbFntVpTxMHmAo', 2], // Raydium CPMM
  ['88gNoDFRZaEYUuif8oXqbeAF8gxtNgQBqwyMSZvwNZFn', 3], // Meteora DAMM v2
  ['CFwz4jvPshhhRHYw2ZjcKHyis9k3kwtypdqUAWhuBgES', 4], // Lean AMM v2
  ['4YKAW6raRYzvARoMnQJYatactzJza19CfQadfmgijKTp', 5], // Meteora DLMM
  [EXTENDED_QUOTE, 4], // Lean AMM v2 with Token-2022 extensions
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
  // Instant or scheduled SOL / USDC launches.
  'GxWQ4FTw6kgvrz159aeK3MEf7wHmUPyn3WEp2ffZTG6C',
  '5QF8ShqABQuYEyA1WESXtKYKVmvAVTD1cBgQtJAUbyDq',
  'FpnV6qn7CRAUhQc4Fg5mQD3yUMQtfFF12tQz1FUuynuy',
  'ArnRnxywPpBsQSKDJK2qZ7R9N4ejL7A3aASnNGfPwnAQ',
  ...CUSTOM_QUOTE_VENUES.keys(),
]

const SALE_SIZE = 744
const SALE_MAGIC = 'DmBj7UCX2BA' // "LLAUNCH1" in base58

const readPubkey = (data, offset) => new PublicKey(data.subarray(offset, offset + 32)).toBase58()
const readU64 = (data, offset) => data.readBigUInt64LE(offset)
const minBigInt = (a, b) => (a < b ? a : b)

// The plain v2 release only permits ImmutableOwner. The extended release
// also permits TransferFeeAmount and TransferHookAccount (187 bytes total).
function validQuoteLayout(program, token, vault) {
  if (token === TOKEN) return program !== EXTENDED_QUOTE && vault.length === 165
  if (token !== TOKEN_2022 || CUSTOM_QUOTE_VENUES.get(program) !== 4) return false
  if (vault.length === 165) return true
  if (vault[165] !== 2 || vault.length > 187) return false
  if (program !== EXTENDED_QUOTE) return vault.length === 170 && vault.readUInt32LE(166) === 7
  const seen = new Set()
  for (let pos = 166; pos < vault.length; ) {
    if (pos + 4 > vault.length) return false
    const type = vault.readUInt16LE(pos)
    const size = vault.readUInt16LE(pos + 2)
    pos += 4
    if (seen.has(type) || pos + size > vault.length) return false
    if (!(type === 7 && size === 0 || type === 2 && size === 8 || type === 15 && size === 1 && vault[pos] === 0))
      return false
    seen.add(type)
    pos += size
  }
  return true
}

function quoteMint(program, sale, data, account) {
  const vault = account?.data
  const token = account?.owner?.toBase58()
  if (!vault || account.executable || !validQuoteLayout(program, token, vault))
    throw Error('Invalid Lean Launch quote account')

  const mint = readPubkey(vault, 0)
  if (!CUSTOM_QUOTE_VENUES.has(program)) {
    if (mint !== USDC || token !== TOKEN) throw Error('Mismatched Lean Launch USDC vault')
    return USDC
  }

  // Use the recorded bump. The vault need not be an associated token account.
  const authority = PublicKey.createProgramAddressSync(
    [Buffer.from('auth'), sale.toBuffer(), data.subarray(8, 9)], new PublicKey(program)
  )
  if (
    readPubkey(vault, 32) !== authority.toBase58() ||
    ![1, 2].includes(vault[108]) ||
    [72, 109, 129].some(offset => vault.readUInt32LE(offset) !== 0) ||
    mint === readPubkey(data, 16) || mint === SOL || mint === NATIVE_2022 ||
    mint === PublicKey.default.toBase58() ||
    (mint === USDC && (token !== TOKEN || data[13] !== 6))
  ) throw Error('Mismatched Lean Launch quote vault')
  return mint
}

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
      const batch = saleRows.slice(n, n + 48)
      const keys = batch.flatMap(({ pubkey, account: { data } }) =>
        data[9] === 1 ? [pubkey, new PublicKey(readPubkey(data, 80))] : [pubkey]
      )
      const snapshot = await readSnapshot(keys)

      let i = 0
      for (const { pubkey, account } of batch) {
        const record = snapshot[i++]
        const data = record?.data
        if (
          !data ||
          String(record.owner) !== program ||
          data.length !== SALE_SIZE ||
          data.toString('ascii', 0, 8) !== 'LLAUNCH1' ||
          data[9] !== account.data[9] ||
          (CUSTOM_QUOTE_VENUES.has(program) && (data[9] !== 1 || data[10] !== CUSTOM_QUOTE_VENUES.get(program))) ||
          data[9] > 1 ||
          ![1, 2, 3].includes(data[11])
        ) {
          throw Error('Unknown Lean Launch sale')
        }

        const isToken = data[9] === 1
        if (isToken && keys[i]?.toBase58() !== readPubkey(data, 80)) {
          throw Error('Changed Lean Launch quote vault')
        }
        const quoteAccount = isToken ? snapshot[i++] : null

        if (!readU64(data, 264)) continue
        const owed = readU64(data, 256) - readU64(data, 272) - readU64(data, 288)
        if (owed < 0n) throw Error('Invalid quote liability')
        if (!owed) continue

        if (isToken) {
          const vault = readPubkey(data, 80)
          if (seenVaults.has(vault)) throw Error('Duplicate Lean Launch vault')
          seenVaults.add(vault)
          const mint = quoteMint(program, pubkey, data, quoteAccount)
          // Only spendable tokens back receipts. Token-2022 withheld fees
          // live outside this amount and must not be added or deducted again.
          const held = readU64(quoteAccount.data, 64)
          api.add(mint, minBigInt(held, owed).toString())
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
    'Unsettled Fair Launch SOL and token contributions, including outstanding refunds, capped at each escrow balance. Token balances use the quote vault mint. Excludes rent, settled proceeds, paid refunds, withheld transfer fees and closed-receipt dust.',
  solana: { tvl },
}
