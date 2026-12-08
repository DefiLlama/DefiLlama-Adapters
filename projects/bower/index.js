const { Program } = require('@project-serum/anchor')
const { PublicKey } = require('@solana/web3.js')
const { getConnection } = require('../helper/solana')
const kaminoIdl = require('../kamino-lending/kamino-lending-idl.json')

const WSOL = 'So11111111111111111111111111111111111111112'
const BOWER_PROGRAM = new PublicKey('5ZfN6LSr6zp54uBRnjbK83jwyeNrts2AwhfnBobruXyt')
const KLEND_PROGRAM = new PublicKey('KLend2g3cP87fffoy8q1mQqGKjrxjC8boSyAYavgmjD')
const SOL_RESERVE = new PublicKey('d4A2prbA2whesmvHaL88BH6Ewn5N4bTSU2Ze8P6Bc4Q')
const [VAULT] = PublicKey.findProgramAddressSync(
  [Buffer.from('vault'), SOL_RESERVE.toBuffer()],
  BOWER_PROGRAM,
)

// Anchor account:Vault discriminator, followed by nine Pubkeys before totalShares.
const VAULT_DISCRIMINATOR = Buffer.from([211, 8, 232, 43, 2, 152, 117, 119])
const RESERVE_OFFSET = 8 + (4 * 32)
const TOTAL_SHARES_OFFSET = 8 + (9 * 32)
const FRACTION_SCALE = 1n << 60n

function decodeVault(accountInfo) {
  if (!accountInfo) throw new Error(`Bower vault not found: ${VAULT}`)
  if (!accountInfo.owner.equals(BOWER_PROGRAM)) throw new Error('Unexpected Bower vault owner')

  const data = accountInfo.data
  if (data.length < TOTAL_SHARES_OFFSET + 8 || !data.subarray(0, 8).equals(VAULT_DISCRIMINATOR)) {
    throw new Error('Unexpected Bower vault layout')
  }
  if (!new PublicKey(data.subarray(RESERVE_OFFSET, RESERVE_OFFSET + 32)).equals(SOL_RESERVE)) {
    throw new Error('Bower vault is bound to an unexpected Kamino reserve')
  }

  return { totalShares: data.readBigUInt64LE(TOTAL_SHARES_OFFSET) }
}

function reserveValuePerKToken(reserve) {
  const liquidity = reserve.liquidity
  const availableSf = BigInt(liquidity.availableAmount.toString()) * FRACTION_SCALE
  const totalSupplySf = availableSf
    + BigInt(liquidity.borrowedAmountSf.toString())
    - BigInt(liquidity.accumulatedProtocolFeesSf.toString())
    - BigInt(liquidity.accumulatedReferrerFeesSf.toString())
    - BigInt(liquidity.pendingReferrerFeesSf.toString())
  const kTokenSupply = BigInt(reserve.collateral.mintTotalSupply.toString())

  if (totalSupplySf <= 0n || kTokenSupply === 0n) return null
  return { totalSupplySf, kTokenSupply }
}

async function tvl(api) {
  const connection = getConnection()
  const kamino = new Program(kaminoIdl, KLEND_PROGRAM, {
    connection,
    publicKey: PublicKey.unique(),
  })

  const [vaultInfo, reserve] = await Promise.all([
    connection.getAccountInfo(VAULT),
    kamino.account.reserve.fetch(SOL_RESERVE),
  ])
  const { totalShares } = decodeVault(vaultInfo)
  if (totalShares === 0n) return

  if (!reserve.liquidity.mintPubkey.equals(new PublicKey(WSOL))) {
    throw new Error('Kamino reserve liquidity mint is not wSOL')
  }
  const rate = reserveValuePerKToken(reserve)
  if (!rate) throw new Error('Cannot value shares against an empty Kamino reserve')

  // Shares are the kTokens owed to depositors. kTokens above totalShares are
  // sweepable donations/rounding surplus and accrued wSOL fees are not user TVL.
  // Kamino's exchange rate is total liquidity / kToken supply. All amounts stay
  // in raw units; the SDK applies wSOL's decimals and current price.
  const solOwed = totalShares * rate.totalSupplySf / (rate.kTokenSupply * FRACTION_SCALE)
  api.add(WSOL, solOwed.toString())
}

module.exports = {
  // The underlying SOL is also included in Kamino Lend's listed TVL.
  doublecounted: true,
  timetravel: false,
  methodology: 'Counts depositor-owned shares in the Bower SOL vault, converted from Kamino kTokens to wSOL using the on-chain reserve exchange rate. Withdrawal fees and sweepable surplus are excluded.',
  solana: { tvl },
}
