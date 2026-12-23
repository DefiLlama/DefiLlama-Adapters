const { PublicKey } = require('@solana/web3.js')
const { getConnection, sumTokens2 } = require('../helper/solana')

const PROGRAM_ID = new PublicKey('FW6zUqn4iKRaeopwwhwsquTY6ABWLLgjxtrC3VPnaWBf')

// Pool accounts are 605 bytes and start with the 8-byte discriminator 4d4607d1d96421f2 (base58 below).
// Token vault 0 is at bytes 54-85 and token vault 1 at bytes 169-200.
const POOL_SIZE = 605
const POOL_DISCRIMINATOR = 'Dveibw2jqkM'
const SLICE_OFFSET = 54
const SLICE_LENGTH = 147

async function tvl(api) {
  const pools = await getConnection().getProgramAccounts(PROGRAM_ID, {
    filters: [
      { dataSize: POOL_SIZE },
      { memcmp: { offset: 0, bytes: POOL_DISCRIMINATOR } },
    ],
    dataSlice: { offset: SLICE_OFFSET, length: SLICE_LENGTH },
  })
  const tokenAccounts = pools.flatMap(({ account }) => [
    new PublicKey(account.data.subarray(0, 32)).toBase58(),
    new PublicKey(account.data.subarray(115, 147)).toBase58(),
  ])
  return sumTokens2({ api, tokenAccounts })
}

module.exports = {
  timetravel: false,
  methodology:
    'TVL is the value of the two token vaults recorded in every Whalestreet pool account. Pools are discovered on-chain from the Whalestreet program by their size and discriminator, so new pools are included automatically.',
  solana: { tvl },
}
