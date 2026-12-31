const { PublicKey } = require('@solana/web3.js')
const { getConnection } = require('../helper/solana')

// layout from Orca's SDK (orca_wavebreak crate, src/generated/accounts/bonding_curve.rs): a 1 byte account type, then the curve
const WAVEBREAK = new PublicKey('waveQX2yP3H1pVU8djGvEHmYg8uamQ84AuyGtpsrXTF')
const BONDING_CURVE_SIZE = 2048
const BONDING_CURVE_TYPE = '3' // base58 of the account type byte 2
const QUOTE_MINT = 33
const QUOTE_AMOUNT = 208
const GRADUATION_TARGET = 240
const GRADUATION_TIME = 248
const GRADUATION_METHODS = 284 // 8 entries of 128 bytes, `graduated` flag at +1
const GRADUATION_METHOD_SIZE = 128
const SLICE_START = QUOTE_MINT
const SLICE_END = GRADUATION_METHODS + 8 * GRADUATION_METHOD_SIZE

async function tvl(api) {
  const accounts = await getConnection().getProgramAccounts(WAVEBREAK, {
    filters: [{ dataSize: BONDING_CURVE_SIZE }, { memcmp: { offset: 0, bytes: BONDING_CURVE_TYPE } }],
    dataSlice: { offset: SLICE_START, length: SLICE_END - SLICE_START },
  })
  const now = BigInt(api.timestamp)
  for (const { account: { data } } of accounts) {
    const at = (offset) => offset - SLICE_START
    const quoteAmount = data.readBigUInt64LE(at(QUOTE_AMOUNT))
    const graduationTarget = data.readBigUInt64LE(at(GRADUATION_TARGET))
    const graduationTime = data.readBigInt64LE(at(GRADUATION_TIME))
    // same status rule as Orca's SDK examples; graduated curves seed a Whirlpool, which is counted under Orca DEX
    if (quoteAmount >= graduationTarget) continue
    if (graduationTime > 0n && graduationTime <= now) continue
    let graduated = false
    for (let i = 0; i < 8; i++) if (data[at(GRADUATION_METHODS + i * GRADUATION_METHOD_SIZE + 1)]) graduated = true
    if (graduated) continue
    api.add(new PublicKey(data.subarray(at(QUOTE_MINT), at(QUOTE_MINT) + 32)).toString(), quoteAmount.toString())
  }
}

module.exports = {
  timetravel: false,
  methodology: 'Counts the quote tokens (SOL, USDC) raised in Wavebreak bonding curves that have not graduated yet. The launched tokens are not counted, and graduated curves are counted under Orca DEX.',
  solana: { tvl },
}
