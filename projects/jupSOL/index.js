const { getSolBalanceFromStakePool, sumTokens2 } = require('../helper/solana')
const { queryAllium } = require('../helper/allium')

const POOL = '8VpRhuxa7sUUepdY3kQiTmX9rS5vx4WgaXiAnXq4KCtr'
const STAKE_POOL_PROGRAM = 'SPMBzsVUuoHA4Jm6KunbsotaahvVikZs1JyTW6iJvbn'
const WITHDRAW_AUTHORITY = 'EMjuABxELpYWYEwjkKmQKBNCwdaFAy4QYAs6W9bDQDNw'
const RESERVE_STAKE = 'FMAWbzuxsgbgndArunedwxXPA6sweaVUGGgadCpSxau2'

const startOfTodayUTC = () => {
  const d = new Date()
  return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 1000)
}

// The pool's per-validator stake accounts, from the stake pool's AddValidatorToPool instruction.
// Kept separate from the balance lookup: joining the two in a single Allium query takes minutes.
const stakeAccountsSql = `
  SELECT DISTINCT accounts[5]::string AS stake_account
  FROM solana.raw.success_nonvoting_inner_outer_instructions
  WHERE program_id = '${STAKE_POOL_PROGRAM}'
    AND ARRAY_CONTAINS('${WITHDRAW_AUTHORITY}'::variant, accounts)
    AND data_hex_first2 ILIKE '%01'   -- AddValidatorToPool
    AND block_timestamp >= '2024-04-01'   -- pool created 2024-04-02`

async function tvl(api) {
  // Historical (timetravel): RPC only exposes the pool account's current state, and the SOL backing
  // jupSOL lives across many rotating stake accounts. So for past dates we reconstruct the total from
  // the pool's stake-account balances.
  if (api.timestamp && api.timestamp < startOfTodayUTC()) {
    const rows = await queryAllium(stakeAccountsSql)
    if (!rows.length) throw new Error('jupSOL: Allium returned no pool stake accounts')
    // for past dates sumTokens2 reads Allium's end-of-day balances
    await sumTokens2({ api, solOwners: [RESERVE_STAKE, ...rows.map(i => i.stake_account)] })
    if (!Object.keys(api.getBalances()).length) throw new Error('jupSOL: Allium returned no stake account balances')
    return
  }

  await getSolBalanceFromStakePool(POOL, api)
}

module.exports = {
  timetravel: true,
  methodology: 'Total SOL staked in the jupSOL stake pool. Current TVL is read on-chain from the stake pool account; historical TVL is reconstructed from the pool stake-account SOL balances',
  solana: {
    tvl
  }
}
