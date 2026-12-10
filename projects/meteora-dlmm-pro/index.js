const crypto = require('crypto')
const { PublicKey } = require('@solana/web3.js')
const bs58 = require('bs58').default || require('bs58')
const { chains: { svm } } = require('@defillama/sdk')
const { sumTokens2 } = require('../helper/solana')

const DLMM_PRO_PROGRAM = 'dPro1D5wiqnGMH8vMDG23jh35btTHoWdyqXjqkqxe8n'
// Pool account layout from the program IDL: https://github.com/MeteoraAg/dlmm-pro-sdk/blob/main/src/idl/dlmm-pro/dlmm_pro.json
// 8-byte discriminator, token_x_mint, token_y_mint, then reserve_x and reserve_y (32 bytes each)
const POOL_DISCRIMINATOR = crypto.createHash('sha256').update('account:Pool').digest().subarray(0, 8)
const RESERVES_OFFSET = 72

async function tvl(api) {
  const pools = await svm.getProgramAccounts({
    programId: DLMM_PRO_PROGRAM,
    filters: [{ memcmp: { offset: 0, bytes: bs58.encode(POOL_DISCRIMINATOR) } }],
    dataSlice: { offset: RESERVES_OFFSET, length: 64 },
  })
  if (!pools.length) throw new Error('meteora-dlmm-pro: no pool accounts found')

  const tokenAccounts = pools.flatMap(({ account }) => {
    const data = Buffer.from(account.data[0], 'base64')
    return [new PublicKey(data.subarray(0, 32)).toBase58(), new PublicKey(data.subarray(32, 64)).toBase58()]
  })
  return sumTokens2({ api, tokenAccounts })
}

module.exports = {
  timetravel: false,
  start: '2026-11-06',
  methodology: 'TVL is the sum of token balances in the reserve accounts of every Meteora DLMM Pro pool, read onchain from the DLMM Pro program. Reserves hold LP liquidity, open limit orders, and LP and protocol swap fees not yet claimed.',
  solana: { tvl },
}
