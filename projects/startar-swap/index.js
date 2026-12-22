const { sumTokens2 } = require('../helper/unwrapLPs')

const KHACN = '0xA4Fd4e032C43de2c0EfDDCe2ec4E27b6FAbBBBab'
const WETH = '0x4200000000000000000000000000000000000006'

// Isolated pool contracts holding the ERC20 balances directly.
// The Uniswap V4 pool is excluded: its liquidity sits in the shared PoolManager.
const POOLS = [
  '0x67ac8e30AC35C45AF5867ef601CC1f1288e22162', // Uniswap V2 KHACN/WETH
  '0xcCbacb7Cdd5f908a01efBeF26CAa8805106958a2', // Aerodrome Slipstream KHACN/WETH
  '0x1c6e548cDAF300052b831330d2D717Eb04d01535', // DODO PMM KHACN/WETH
]

async function tvl(api) {
  return sumTokens2({ api, owners: POOLS, tokens: [KHACN, WETH] })
}

module.exports = {
  methodology: 'Counts KHACN and WETH held by the Startar Swap pool contracts on Base: Uniswap V2 pair, Aerodrome Slipstream pool and DODO PMM pool. The Uniswap V4 pool is excluded because its liquidity is held in the shared PoolManager contract.',
  start: '2026-12-18',
  base: { tvl },
}
