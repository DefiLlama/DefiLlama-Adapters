const { PublicKey } = require('@solana/web3.js')
const { getMultipleAccounts } = require('../helper/solana')

const VAULT = '2ADEmmqhQkFUZzdsmZUwefR6TDx5DE7hLn2AGUTC57j8'

// Vault is an Anchor zero-copy account: 8-byte discriminator, then fixed offsets.
const PENDING_DEPOSIT = 8 + 8
const PENDING_OFFRAMPED = 8 + 16
const STABLECOIN_MINT = 8 + 336
const VTOKEN_MINT = 8 + 368

const pubkey = (data, offset) => new PublicKey(data.subarray(offset, offset + 32)).toString()

async function tvl(api) {
  const [vaultInfo] = await getMultipleAccounts([VAULT])
  const vault = Buffer.from(vaultInfo.data)
  const epic = pubkey(vault, VTOKEN_MINT)
  const [epicMint] = await getMultipleAccounts([epic])

  api.add(epic, Buffer.from(epicMint.data).readBigUInt64LE(36).toString())
  api.add(pubkey(vault, STABLECOIN_MINT), (vault.readBigUInt64LE(PENDING_DEPOSIT) + vault.readBigUInt64LE(PENDING_OFFRAMPED)).toString())
}

module.exports = {
  timetravel: false,
  methodology:
    'EPIC supply, plus USDC deposited into the vault and not yet settled into EPIC (held in the vault or sent to the fund for investment).',
  solana: { tvl },
}
