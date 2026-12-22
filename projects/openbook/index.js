const { getConnection, blacklistedTokens_default, } = require('../helper/solana')
const { getCache, setCache } = require('../helper/cache')
const sdk = require('@defillama/sdk')
const { PublicKey } = require("@solana/web3.js")
const blacklistedTokens = new Set(blacklistedTokens_default)

const PROGRAM_ID = 'srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX'
const CACHE_NAME = 'openbook'
const MARKET_SIZE = 388
// market state: ownAddress at 13, baseMint 53, quoteMint 85, baseVault 117, baseDepositsTotal 149, baseFeesAccrued 157,
// quoteVault 165, quoteDepositsTotal 197, quoteFeesAccrued 205
const OWN_ADDRESS_OFFSET = 13
const BASE_MINT_OFFSET = 53
const DEPOSITS_OFFSET = 149
const RESCAN_INTERVAL = 24 * 3600
const SHARD_COUNT = 256
// The runner kills the adapter after 20 minutes, so a run stops starting new scans well before that.
const SCAN_BUDGET_MS = 13 * 60 * 1000
const CHECKPOINT_INTERVAL_MS = 60 * 1000

// The program has 750k markets and only ~1k of them hold deposits. Pulling all of them in one getProgramAccounts
// call is a ~120MB response that the rpc cannot produce within the 300s fetch timeout ("fetch failed" on every run).
// So the scan is split by the first byte of the market address (256 small responses) and only keeps the markets that
// hold something: those are then read by address on every run.
// One shard takes ~15s on the production rpc, so the 256 of them do not fit in a run (it was killed at 20 minutes with
// 74 requests done, and nothing kept). Each shard's result is therefore stored as soon as it is known, and a run scans
// as many shards as fit in its budget: the ones never scanned first, then the ones scanned longest ago, each at most
// once a day. A shard that fails is simply scanned again by a later run.
async function scanShards(shards, save) {
  const connection = getConnection()
  const programId = new PublicKey(PROGRAM_ID)
  const now = Math.floor(Date.now() / 1000)
  const due = [...Array(SHARD_COUNT).keys()]
    .filter(shard => !shards[shard] || now - shards[shard].scannedAt > RESCAN_INTERVAL)
    .sort((a, b) => (shards[a]?.scannedAt ?? 0) - (shards[b]?.scannedAt ?? 0))
  const start = Date.now()
  let lastCheckpoint = start
  let scanned = 0
  let lastError

  await sdk.util.runInPromisePool({
    items: due,
    concurrency: 3,
    processor: async (shard) => {
      if (Date.now() - start > SCAN_BUDGET_MS) return
      let accounts
      try {
        accounts = await connection.getProgramAccounts(programId, {
          filters: [
            { dataSize: MARKET_SIZE },
            { memcmp: { offset: OWN_ADDRESS_OFFSET, bytes: sdk.chains.svm.base58Encode(Uint8Array.from([shard])) } },
          ],
          dataSlice: { offset: DEPOSITS_OFFSET, length: 64 },
        })
      } catch (e) {
        lastError = e
        return
      }
      const markets = []
      for (const { pubkey, account: { data } } of accounts) {
        const total = data.readBigUInt64LE(0) + data.readBigUInt64LE(8) + data.readBigUInt64LE(48) + data.readBigUInt64LE(56)
        if (total > 0n) markets.push(pubkey.toBase58())
      }
      shards[shard] = { scannedAt: Math.floor(Date.now() / 1000), markets }
      scanned++
      if (Date.now() - lastCheckpoint >= CHECKPOINT_INTERVAL_MS) {
        lastCheckpoint = Date.now()
        await save()
      }
    },
  })
  if (scanned) await save()
  sdk.log(`openbook: scanned ${scanned} of ${due.length} due shards`)
  return { scanned, lastError }
}

async function tvl(api) {
  const cache = await getCache(CACHE_NAME, api.chain)
  const shards = cache.shards ?? {}
  const { scanned, lastError } = await scanShards(shards, () => setCache(CACHE_NAME, api.chain, { shards }))

  // a market list with shards missing would report part of the tvl as if it were all of it
  const known = Object.keys(shards).length
  if (known < SHARD_COUNT) {
    if (!scanned && lastError) throw lastError
    throw new Error(`openbook: first scan of the markets is still in progress (${known}/${SHARD_COUNT} shards done), tvl is reported once it completes`)
  }
  const markets = Object.values(shards).flatMap(shard => shard.markets)
  sdk.log('#markets with deposits', markets.length)

  const infos = await sdk.chains.svm.getAccounts({ chain: api.chain, accounts: markets, dataSlice: { offset: BASE_MINT_OFFSET, length: 160 }, chunkSize: 99, concurrency: 1 })
  infos.forEach((info) => {
    if (!info || info.owner !== PROGRAM_ID) return
    const data = Buffer.from(info.data[0], 'base64')
    if (data.length < 160) return
    const baseToken = new PublicKey(data.subarray(0, 32)).toBase58()
    const quoteToken = new PublicKey(data.subarray(32, 64)).toBase58()
    const baseBal = data.readBigUInt64LE(96) + data.readBigUInt64LE(104)
    const quoteBal = data.readBigUInt64LE(144) + data.readBigUInt64LE(152)
    if (!blacklistedTokens.has(baseToken)) api.add(baseToken, baseBal.toString())
    if (!blacklistedTokens.has(quoteToken)) api.add(quoteToken, quoteBal.toString())
  })
}

module.exports = {
  timetravel: false,
  solana: { tvl, },
}
