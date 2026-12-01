const { ethers } = require('ethers')
const { get } = require('../helper/http')
const { staking } = require('../helper/staking')
const { addUniV4PoolReserves, chainConfig } = require('../helper/uniswapV4')
const { sumTokens2 } = require('../helper/unwrapLPs')

// Regents Autolaunch (https://regents.sh/autolaunch)
// Contracts & deployment receipts: https://github.com/regents-ai/autolaunch/tree/main/contracts
// Published ABIs: https://regents.sh/autolaunch/contracts/abi

const API_BASE = 'https://regents.sh/api/v1/autolaunch'

const BASE_COVERED_CALLS_AMZN = '0xee5B494B7974FeA38Add81a92eA3C794AdB8DDE6'
const BASE_AMZNC = '0xb200000000000000000000d9192b6B456483C2E8'
const BASE_USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'

const BASE_REGENT_STAKING = '0xb027dc261636e30cbc0fe25b2f8e1ed273354ab5'
const BASE_REGENT = '0x6f89bca4ea5931edfcb09786267b251dee752b07'

const POOL_FEE = 3000
const POOL_TICK_SPACING = 60

const BASE_HOOKS = [
  '0x1F4E9AD63d95531d44eC90A700F21F0bBD40e044', // Revstake v1 RegentFeeHook
  '0x72bE4F7FAE670e42048697e010699316318A2044', // Revstake v2 RegentFeeHook
  '0xcCc1F9f049AADF419Ae15CB976AE61c38c28e044', // Revstake v3 RegentFeeHook
  '0x3820CD7413BC2EF795229C39C648326D99c8e0cC', // Memestock v1 StocksFeeHookV1
  '0x385E40e1c07c215Ad1a7f5D8c2B878507dc520cc', // Memestock v2 StocksFeeHookV1
  '0x48B5F05910b3c548e97d9C9E7F85CdE076B260cc', // Memestock v3 StocksFeeHookV1
]

const ROBINHOOD_HOOKS = [
  '0xea3Bea7E546CB12aBf6eCB168Cb4bb17fc9A60CC', // Memestock v1 RobinhoodFeeHookV1
  '0x073AF13E3Cb4be2f5200e2f0e97ffc7e5fe5A0CC', // Memestock v2 RobinhoodFeeHookV1
]

const abiCoder = ethers.AbiCoder.defaultAbiCoder()

function sortPair(a, b) {
  return a.toLowerCase() < b.toLowerCase() ? [a, b] : [b, a]
}

function computePoolId(token0, token1, hook) {
  return ethers.keccak256(
    abiCoder.encode(
      ['address', 'address', 'uint24', 'int24', 'address'],
      [token0, token1, POOL_FEE, POOL_TICK_SPACING, hook]
    )
  )
}

async function fetchGraduatedTokens(chain) {
  const tokens = []
  let cursor = null
  for (let page = 0; page < 20; page++) {
    const query = new URLSearchParams({ chain, limit: '50' })
    if (cursor) query.set('after', cursor)
    const res = await get(`${API_BASE}/tokens?${query.toString()}`)
    const rows = res?.data ?? []
    tokens.push(...rows)
    cursor = res?.pagination?.next_cursor ?? null
    if (!cursor || !rows.length) break
  }
  return tokens
}

function candidatePools(tokens, hooks) {
  const pools = []
  for (const token of tokens) {
    const tokenAddr = token?.address
    const quoteAddr = token?.quote_token?.address
    if (!tokenAddr || !quoteAddr) continue
    const [token0, token1] = sortPair(tokenAddr, quoteAddr)
    for (const hook of hooks) {
      pools.push({
        id: computePoolId(token0, token1, hook),
        token0,
        token1,
        spacing: POOL_TICK_SPACING,
      })
    }
  }
  return pools
}

async function baseTvl(api) {
  // 1. Escrowed stock collateral and standing USDC bids in CoveredCallsV2
  const tokensAndOwners = [
    [BASE_AMZNC, BASE_COVERED_CALLS_AMZN],
    [BASE_USDC, BASE_COVERED_CALLS_AMZN],
  ]

  // 2. Stock collateral held in Isolated After-Hours ExposureSeriesV1 contracts
  const seriesRes = await get(`${API_BASE}/after-hour-stocks`)
  for (const series of seriesRes?.data ?? []) {
    if (series?.address && series?.stock?.address) {
      tokensAndOwners.push([series.stock.address, series.address])
    }
  }

  await sumTokens2({ api, tokensAndOwners })

  // 3. Permanently locked Uniswap v4 pools carrying Autolaunch fee hooks (reserves read onchain via StateView)
  const tokens = await fetchGraduatedTokens('base')
  const pools = candidatePools(tokens, BASE_HOOKS)
  await addUniV4PoolReserves({ api, pools, stateView: chainConfig.base.stateView })
}

async function robinhoodTvl(api) {
  const tokens = await fetchGraduatedTokens('robinhood')
  const pools = candidatePools(tokens, ROBINHOOD_HOOKS)
  await addUniV4PoolReserves({ api, pools, stateView: chainConfig.robinhood.stateView })
}

module.exports = {
  doublecounted: true,
  methodology:
    'TVL counts tokenized stock collateral and escrowed USDC bids in Regents Autolaunch CoveredCallsV2, tokenized stock collateral in Isolated After-Hours ExposureSeriesV1 vaults, and liquidity in permanently locked Uniswap v4 pools carrying Autolaunch Revstake and Memestock fee hooks on Base and Robinhood Chain (enumerated via public discovery endpoints and reconstructed fully onchain via StateView and ERC-20 balanceOf). Staking counts $REGENT staked in the Regents staking contract on Base. Uniswap v4 pool liquidity sits inside Uniswap v4 PoolManager and is marked doublecounted.',
  start: '2026-09-22',
  base: {
    tvl: baseTvl,
    staking: staking(BASE_REGENT_STAKING, BASE_REGENT),
  },
  robinhood: {
    tvl: robinhoodTvl,
  },
}
