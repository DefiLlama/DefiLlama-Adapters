const { PublicKey } = require('@solana/web3.js')
const { getMultipleAccounts } = require('../helper/solana')

const VAULT = '2ADEmmqhQkFUZzdsmZUwefR6TDx5DE7hLn2AGUTC57j8'

// Vault is an Anchor zero-copy account: 8-byte discriminator, then fixed offsets.
const PENDING_DEPOSIT = 8 + 8
const PENDING_OFFRAMPED = 8 + 16
const STABLECOIN_MINT = 8 + 336
const VTOKEN_MINT = 8 + 368
const VTOKEN_PRICE_FEED = 8 + 560

const pubkey = (data, offset) => new PublicKey(data.subarray(offset, offset + 32)).toString()
const mintSupply = (data) => data.readBigUInt64LE(36)
const mintDecimals = (data) => BigInt(data[44])

async function tvl(api) {
  const [vaultInfo] = await getMultipleAccounts([VAULT])
  const vault = Buffer.from(vaultInfo.data)
  const stablecoin = pubkey(vault, STABLECOIN_MINT)

  const [epic, usdc, feed] = (await getMultipleAccounts([pubkey(vault, VTOKEN_MINT), stablecoin, pubkey(vault, VTOKEN_PRICE_FEED)]))
    .map((info) => Buffer.from(info.data))

  const price = feed.readBigUInt64LE(8)
  const priceDecimals = BigInt(feed[16])
  const epicValue = (mintSupply(epic) * price * 10n ** mintDecimals(usdc)) / 10n ** (mintDecimals(epic) + priceDecimals)
  const pending = vault.readBigUInt64LE(PENDING_DEPOSIT) + vault.readBigUInt64LE(PENDING_OFFRAMPED)

  api.add(stablecoin, (epicValue + pending).toString())
}

module.exports = {
  timetravel: false,
  methodology:
    'EPIC supply valued at the vault oracle price, plus USDC deposited into the vault and not yet settled into EPIC (held in the vault or sent to the fund for investment).',
  solana: { tvl },
}
