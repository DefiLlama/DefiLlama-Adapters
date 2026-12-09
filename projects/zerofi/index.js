const { PublicKey } = require('@solana/web3.js')
const { getConnection, sumTokens2 } = require('../helper/solana')

const PROGRAM_ID = new PublicKey('ZERor4xhbUycZ6gb9ntrhqscUcZmAbQDjEAtCf4hbZY')

// Each reserve account (1,072 bytes) records one token vault at bytes 40-71. The reserves cover every
// vault used by ZeroFi markets; several markets can share a vault, and sumTokens2 counts each one once.
const RESERVE_SIZE = 1072
const VAULT_OFFSET = 40

async function tvl(api) {
  const reserves = await getConnection().getProgramAccounts(PROGRAM_ID, {
    filters: [{ dataSize: RESERVE_SIZE }],
    dataSlice: { offset: VAULT_OFFSET, length: 32 },
  })
  const tokenAccounts = reserves.map(({ account }) => new PublicKey(account.data).toBase58())
  return sumTokens2({ api, tokenAccounts })
}

module.exports = {
  timetravel: false,
  methodology:
    'TVL is the value of the token vaults recorded in every ZeroFi reserve account. Reserves are discovered on-chain from the ZeroFi program by their 1,072-byte size, so new markets are included automatically; a vault shared by several markets is counted once.',
  solana: { tvl },
}
