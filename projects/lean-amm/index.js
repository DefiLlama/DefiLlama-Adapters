// Pool layout and fee rules: https://github.com/Lean-Client/lean-amm/tree/v2/LeanAmmV2
const { getConnection } = require('../helper/solana')
const { getStaticLookupCache } = require('../helper/cache')
const { PublicKey } = require('@solana/web3.js')
const { svm } = require('@defillama/sdk').chains

const V1 = 'AMXwyCL9aEBrbEWdMEi1ro89VCwPhNrQPdeRkGCf9n8E'
const V2 = 'E7t84KhzNoYonT5UmzYKPVvW3WJKazj2Q34A1fhiCDJs'
const CREATION_HINTS = require('./creationHints.json')
const LEAN = 'B2HU7PEkoKmhkMhfZa5tFN3YJdwLeLq6Fg85saoo111'
const TOKEN_PROGRAMS = new Set([
  'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
  'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb',
])

const readPubkey = (data, offset) => new PublicKey(data.subarray(offset, offset + 32)).toBase58()
const readU64 = (data, offset) => data.readBigUInt64LE(offset)
const minBigInt = (a, b) => (a < b ? a : b)

// V2 virtual reserves are price offsets on both concentrated and launch pools.
// Only exclude supply minted directly into a one-sided launch.
// The pool is a signer at creation, and there is no ClosePool instruction.
async function findLaunchSide(connection, address, data) {
  const pool = address.toBase58()
  async function checkCreation(signature) {
    // web3.js 1.x rejects v1 in its parsed-transaction response schema.
    // The SDK's raw transport preserves both v1 and legacy instructions.
    const tx = await svm.call({
      method: 'getTransaction',
      params: [signature, { encoding: 'jsonParsed', commitment: 'finalized', maxSupportedTransactionVersion: 1 }],
    })
    if (tx?.meta?.err !== null || tx.transaction?.signatures?.[0] !== signature) {
      throw Error('Missing finalized Lean creation history')
    }

    const ixs = [
      ...tx.transaction.message.instructions,
      ...(tx.meta.innerInstructions || []).flatMap((g) => g.instructions),
    ]
    for (const ix of ixs) {
      if (String(ix.programId) !== V2 || String(ix.accounts?.[1]) !== pool) continue
      const raw = Buffer.from(svm.base58Decode(ix.data))
      if (raw[0] !== 0) continue

      let side = -1
      for (const i of [0, 1]) {
        const mint = readPubkey(data, 16 + 32 * i)
        const deposit = readU64(raw, 64 + 8 * i)
        if (String(ix.accounts[3 + i]) !== mint || String(ix.accounts[5 + i]) !== readPubkey(data, 80 + 32 * i)) {
          throw Error('Lean creation mismatch')
        }
        if (!deposit || readU64(raw, 64 + 8 * (1 - i))) continue

        const mintedDirect = ixs.some((a) => {
          const info = a.parsed?.info
          return (
            TOKEN_PROGRAMS.has(String(a.programId)) &&
            ['mintTo', 'mintToChecked'].includes(a.parsed?.type) &&
            info?.mint === mint &&
            info.account === String(ix.accounts[10 + i]) &&
            BigInt(info.amount ?? info.tokenAmount.amount) === deposit
          )
        })
        if (mintedDirect) side = i
      }
      return side
    }
  }

  // These signatures only shortcut pagination on a cold cache. Verify the
  // finalized transaction against the live pool, just as for newly found pools.
  const hint = CREATION_HINTS[pool]
  if (hint) {
    try {
      const side = await checkCreation(hint)
      if (side !== undefined) return side
    } catch {
      // A stale hint or unavailable transaction falls back to normal discovery.
    }
  }

  const rows = []
  let before
  for (;;) {
    const page = await connection.getSignaturesForAddress(address, { limit: 1000, before }, 'finalized')
    rows.push(...page.filter((r) => !r.err))
    if (page.length < 1000) break
    const last = page[page.length - 1].signature
    if (before === last) throw Error('Repeated Lean signature page')
    before = last
  }

  // Earlier references to the account can precede creation. Require a
  // successful CreatePool instruction for this exact pair and pool.
  for (const { signature } of rows.reverse()) {
    const side = await checkCreation(signature)
    if (side !== undefined) return side
  }
  throw Error('Lean pool creation unavailable')
}

async function collect(api, staking) {
  const connection = getConnection()
  const launchCache = await getStaticLookupCache('lean-amm', 'solana')
  let minContextSlot = 0
  const seenVaults = new Set()

  const scan = (programId, dataSize, magic) =>
    connection.getProgramAccounts(new PublicKey(programId), {
      commitment: 'finalized',
      minContextSlot,
      filters: [{ dataSize }, { memcmp: { offset: 0, bytes: magic } }],
    })

  // Read each pool and both vaults in one bank. Discovery only supplies
  // addresses. A later swap cannot change one side of the snapshot.
  const readSnapshot = async (keys) => {
    const { context, value } = await connection.getMultipleAccountsInfoAndContext(keys, {
      commitment: 'finalized',
      minContextSlot,
    })
    if (value.length !== keys.length || !Number.isSafeInteger(context.slot) || context.slot < minContextSlot) {
      throw Error('Incomplete Lean snapshot')
    }
    minContextSlot = context.slot
    return value
  }

  function countVault(vault, account, mint, cap, authority, protocolFee = 0n) {
    if ((mint === LEAN) !== staking) return
    if (seenVaults.has(vault)) throw Error('Duplicate Lean vault')
    seenVaults.add(vault)
    if (
      !account ||
      !TOKEN_PROGRAMS.has(account.owner.toBase58()) ||
      account.data.length < 165 ||
      readPubkey(account.data, 0) !== mint ||
      (authority && readPubkey(account.data, 32) !== authority)
    ) {
      throw Error('Mismatched Lean vault')
    }
    const held = readU64(account.data, 64)
    const balance = held > protocolFee ? held - protocolFee : 0n
    api.add(mint, (cap === null ? balance : minBigInt(balance, cap)).toString())
  }

  try {
    for (const isV2 of [false, true]) {
      const programId = isV2 ? V2 : V1
      const poolSize = isV2 ? 1024 : 256
      const magic = isV2 ? 'DkvLjahoKds' : 'DkvLjahoKdr' // "LEANAMM2" / "LEANAMM1" in base58
      const header = isV2 ? 'LEANAMM2' : 'LEANAMM1'

      const rows = (await scan(programId, poolSize, magic)).filter(({ account: { data } }) =>
        [16, 48].some((offset) => (readPubkey(data, offset) === LEAN) === staking)
      )

      for (let n = 0; n < rows.length; n += 32) {
        const batch = rows.slice(n, n + 32)
        const keys = batch.flatMap(({ pubkey, account: { data } }) => [
          pubkey,
          new PublicKey(readPubkey(data, 80)),
          new PublicKey(readPubkey(data, 112)),
        ])
        const snapshot = await readSnapshot(keys)

        for (const [j, { pubkey }] of batch.entries()) {
          const row = snapshot[3 * j]
          const data = row?.data
          if (
            !data ||
            String(row.owner) !== programId ||
            data.length !== poolSize ||
            data.toString('ascii', 0, 8) !== header
          ) {
            throw Error('Unknown Lean pool')
          }

          const omitSide = isV2
            ? await launchCache.get(pubkey.toBase58(), () => findLaunchSide(connection, pubkey, data))
            : readU64(data, 240) > 0n
              ? 0
              : -1

          for (const i of [0, 1]) {
            if (i === omitSide) continue
            const vault = readPubkey(data, 80 + 32 * i)
            const offset = 3 * j + 1 + i
            if (vault !== keys[offset].toBase58()) throw Error('Changed Lean vault')

            const cap = isV2 ? readU64(data, 176 + 8 * i) + readU64(data, 256 + 8 * i) : null
            const authority = isV2 ? readPubkey(data, 144) : null
            const protocolFee = isV2 ? readU64(data, 272 + 8 * i) : 0n
            countVault(vault, snapshot[offset], readPubkey(data, 16 + 32 * i), cap, authority, protocolFee)
          }
        }
      }
    }
  } finally {
    await launchCache.save()
  }
}

module.exports = {
  timetravel: false,
  methodology:
    'Finalized Lean AMM v1 and v2 pool vaults. Virtual reserves, v1 launch inventory, newly minted one-sided v2 launch supply, and v2 protocol fees are excluded. LEAN held in eligible pools is reported separately as staking.',
  solana: {
    tvl: (api) => collect(api, false),
    staking: (api) => collect(api, true),
  },
}
