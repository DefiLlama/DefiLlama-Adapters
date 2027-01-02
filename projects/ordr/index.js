const { PublicKey } = require('@solana/web3.js')
const { getAssociatedTokenAddress, getConnection, getMultipleAccounts, sumTokens2 } = require('../helper/solana')

const PROGRAM_ID = new PublicKey('ordrP2Uu1aSDkUYY3gkukTcVRWSth7YaK5nXsdzRNm4')
const MARKET_ACCOUNT_SIZE = 512
const PUBKEY_SIZE = 32

async function tvl(api) {
  const markets = await getConnection().getProgramAccounts(PROGRAM_ID, {
    filters: [{ dataSize: MARKET_ACCOUNT_SIZE }],
    dataSlice: { offset: 0, length: PUBKEY_SIZE * 3 },
  })

  const holdings = markets.flatMap(({ pubkey, account }) => {
    const [baseMint, quoteMint, maker] = [0, 1, 2].map(
      (i) => new PublicKey(account.data.subarray(i * PUBKEY_SIZE, (i + 1) * PUBKEY_SIZE))
    )
    const [vault] = PublicKey.findProgramAddressSync(
      [Buffer.from('vault'), maker.toBuffer(), pubkey.toBuffer()],
      PROGRAM_ID
    )
    return [baseMint, quoteMint].map((mint) => ({ mint: mint.toBase58(), vault: vault.toBase58() }))
  })

  const mints = [...new Set(holdings.map(({ mint }) => mint))]
  const mintAccounts = await getMultipleAccounts(mints)
  const tokenPrograms = Object.fromEntries(mints.map((mint, i) => [mint, mintAccounts[i]?.owner]))
  const tokenAccounts = holdings.map(({ mint, vault }) => getAssociatedTokenAddress(mint, vault, tokenPrograms[mint]))

  return sumTokens2({ api, tokenAccounts, allowError: true })
}

module.exports = {
  timetravel: false,
  methodology:
    'TVL is the value of the base and quote tokens held in the vault of every ordr market. Markets are read from the ordr program on-chain, so new markets are included automatically. Resting orders are backed by these vaults and are not counted again.',
  solana: { tvl },
}
