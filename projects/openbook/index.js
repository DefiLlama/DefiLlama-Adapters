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

// The program has 750k markets and only ~1k of them hold deposits. Pulling all of them in one getProgramAccounts
// call is a ~120MB response that the rpc cannot produce within the 300s fetch timeout ("fetch failed" on every run).
// So the scan is split by the first byte of the market address (256 small responses), done once a day, and only
// keeps the markets that hold something: those are then read by address on every run.
async function findMarketsWithDeposits() {
  const connection = getConnection()
  const programId = new PublicKey(PROGRAM_ID)
  const markets = []
  await sdk.util.runInPromisePool({
    items: [...Array(256).keys()],
    concurrency: 3,
    processor: async (firstByte) => {
      const accounts = await connection.getProgramAccounts(programId, {
        filters: [
          { dataSize: MARKET_SIZE },
          { memcmp: { offset: OWN_ADDRESS_OFFSET, bytes: sdk.chains.svm.base58Encode(Uint8Array.from([firstByte])) } },
        ],
        dataSlice: { offset: DEPOSITS_OFFSET, length: 64 },
      })
      for (const { pubkey, account: { data } } of accounts) {
        const total = data.readBigUInt64LE(0) + data.readBigUInt64LE(8) + data.readBigUInt64LE(48) + data.readBigUInt64LE(56)
        if (total > 0n) markets.push(pubkey.toBase58())
      }
    },
  })
  return markets
}

async function tvl(api) {
  const cache = await getCache(CACHE_NAME, api.chain)
  const now = Math.floor(Date.now() / 1000)
  let markets = cache.markets ?? []

  if (!markets.length || !cache.lastScan || now - cache.lastScan > RESCAN_INTERVAL) {
    try {
      markets = await findMarketsWithDeposits()
      await setCache(CACHE_NAME, api.chain, { lastScan: now, markets })
    } catch (e) {
      // a failed rescan only delays picking up newly funded markets, the known ones are still read below
      if (!markets.length) throw e
      sdk.log('openbook: market rescan failed, using the cached market list', e?.message ?? e)
    }
  }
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
