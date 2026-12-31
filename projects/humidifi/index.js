const { PublicKey } = require('@solana/web3.js')
const { getConnection, sumTokens2 } = require('../helper/solana')

const PROGRAM_ID = new PublicKey('9H6tua7jkLhdm3w8BvgpTn5LZNU7g4ZynDmCiNN3q6Rp')

// Pool accounts are 1,728 bytes. Their data is obfuscated (the vault keys are not stored in clear),
// so each pool's vaults are found as the SPL Token and Token-2022 accounts the pool owns.
const POOL_SIZE = 1728

async function tvl(api) {
  const pools = await getConnection().getProgramAccounts(PROGRAM_ID, {
    filters: [{ dataSize: POOL_SIZE }],
    dataSlice: { offset: 0, length: 0 },
  })
  return sumTokens2({ api, owners: pools.map(({ pubkey }) => pubkey.toBase58()) })
}

module.exports = {
  timetravel: false,
  methodology:
    'TVL is the value of the SPL Token and Token-2022 balances owned by every HumidiFi pool account. Pools are discovered on-chain as the 1,728-byte accounts of the HumidiFi program, so new pools are included automatically.',
  solana: { tvl },
}
