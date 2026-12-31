const ADDRESSES = require('../helper/coreAssets.json')
const { getConnection, sumTokens2 } = require('../helper/solana')
const { PublicKey } = require('@solana/web3.js')
const { bs58 } = require('@project-serum/anchor/dist/cjs/utils/bytes')

const PHOENIX_PROGRAM = new PublicKey('EtrnLzgbS7nMMy5fbD42kXiUzGg8XQzJ972Xtk1cjWih')
const EMBER_PROGRAM = new PublicKey('EMBERpYNE6ehWmXymZZS2skiFmCa9V5dp14e1iduM5qy')

// USDC backing all perp collateral: Ember vault PDA, seeds [phoenix_program_id, "vault"]
const [USDC_VAULT] = PublicKey.findProgramAddressSync([PHOENIX_PROGRAM.toBuffer(), Buffer.from('vault')], EMBER_PROGRAM)

// native SOL is held as lamports on each trader account, on top of rent
const TRADER_DISCRIMINATOR = Buffer.from('296149696ed67009', 'hex')

// SPL spot collateral (cbBTC, wETH, JitoSOL, ...) sits in custody ATAs of per-trader wallet PDAs.
// The perp asset map keeps each asset's credited total across all traders (currGlobalBalance),
// so one account read covers every trader. Its address is stored in the global configuration.
const [GLOBAL_CONFIG] = PublicKey.findProgramAddressSync([Buffer.from('global')], PHOENIX_PROGRAM)
const PERP_ASSET_MAP_KEY_OFFSET = 360
// spot entry: symbol [u8; 16], asset index u32 in the 0xFFFE____ band, 4 bytes padding, then metadata:
// mint (32), decimals u32, perp asset index u32, max per trader u64, max global u64, curr global u64, ..., flags u8
const SPOT_FLAG_IS_ACTIVE = 1

function getSpotCollateral(data) {
  const assets = []
  for (let o = 16; o + 120 <= data.length; o += 8) {
    if (data.readUInt32LE(o) >>> 16 !== 0xfffe) continue
    const symbol = data.subarray(o - 16, o).toString('latin1').replace(/\0+$/, '')
    const decimals = data.readUInt32LE(o + 40)
    const flags = data[o + 112]
    if (!/^[A-Za-z0-9]{2,16}$/.test(symbol) || decimals > 18 || !(flags & SPOT_FLAG_IS_ACTIVE)) continue
    assets.push({ symbol, mint: new PublicKey(data.subarray(o + 8, o + 40)).toBase58(), balance: data.readBigUInt64LE(o + 64) })
  }
  return assets
}

async function tvl(api) {
  const connection = getConnection()
  const traders = await connection.getProgramAccounts(PHOENIX_PROGRAM, {
    filters: [{ memcmp: { offset: 0, bytes: bs58.encode(TRADER_DISCRIMINATOR) } }],
    dataSlice: { offset: 0, length: 0 },
  })

  // trader accounts come in several sizes, each with its own rent-exempt minimum
  const rentBySize = {}
  for (const size of new Set(traders.map(({ account }) => account.space)))
    rentBySize[size] = await connection.getMinimumBalanceForRentExemption(size)

  const lamports = traders.reduce((sum, { account }) => sum + Math.max(account.lamports - rentBySize[account.space], 0), 0)
  api.add(ADDRESSES.solana.SOL, lamports)

  const global = await connection.getAccountInfo(GLOBAL_CONFIG)
  const assetMapKey = new PublicKey(global.data.subarray(PERP_ASSET_MAP_KEY_OFFSET, PERP_ASSET_MAP_KEY_OFFSET + 32))
  const assetMap = await connection.getAccountInfo(assetMapKey)
  if (!assetMap || !assetMap.owner.equals(PHOENIX_PROGRAM)) throw new Error('phoenix-perp: perp asset map not found')
  for (const { mint, balance } of getSpotCollateral(assetMap.data))
    if (balance > 0n) api.add(mint, balance.toString())

  return sumTokens2({ api, tokenAccounts: [USDC_VAULT.toBase58()] })
}

module.exports = {
  timetravel: false,
  methodology: 'TVL is trader funds on Phoenix perps: USDC held in the Ember vault that backs all deposits, plus native SOL held on trader accounts (rent excluded), plus SPL spot collateral (cbBTC, wETH, JitoSOL and others) credited to traders, read from the perp asset map.',
  solana: { tvl },
}
