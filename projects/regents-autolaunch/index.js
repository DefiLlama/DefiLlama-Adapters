const { ethers } = require('ethers')
const { get } = require('../helper/http')
const { getConfig } = require('../helper/cache')
const { addUniV4PoolReserves, chainConfig } = require('../helper/uniswapV4')
const { sumTokens2 } = require('../helper/unwrapLPs')

// Regents Autolaunch (https://regents.sh/autolaunch)
// Contracts & deployment receipts: https://github.com/regents-ai/autolaunch/tree/main/contracts
// Published ABIs: https://regents.sh/autolaunch/contracts/abi

const API_BASE = 'https://regents.sh/api/v1/autolaunch'
const MAX_TOKEN_PAGES = 20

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
  return getConfig(`regents-autolaunch/tokens-${chain}`, undefined, {
    fetcher: async () => {
      const tokens = []
      let cursor = null
      for (let page = 0; page < MAX_TOKEN_PAGES; page++) {
        const query = new URLSearchParams({ chain, limit: '50' })
        if (cursor) query.set('after', cursor)
        const res = await get(`${API_BASE}/tokens?${query.toString()}`)
        if (!Array.isArray(res?.data)) throw new Error(`bad ${chain} tokens page`)
        res.data.forEach(({ address, quote_token }) => tokens.push({ address, quote: quote_token?.address }))
        cursor = res.pagination?.next_cursor ?? null
        if (!cursor) break
      }
      if (cursor) throw new Error(`more than ${MAX_TOKEN_PAGES} pages of ${chain} tokens`)
      if (!tokens.length) throw new Error(`no graduated ${chain} tokens`)
      return tokens
    },
  })
}

async function fetchExposureSeries() {
  return getConfig('regents-autolaunch/after-hour-stocks', undefined, {
    fetcher: async () => {
      const res = await get(`${API_BASE}/after-hour-stocks`)
      const series = (res?.data ?? []).map(({ address, stock }) => ({ address, stock: stock?.address }))
      if (!series.length) throw new Error('no after-hours series')
      return series
    },
  })
}

function candidatePools(tokens, hooks) {
  const pools = []
  for (const { address, quote } of tokens) {
    if (!address || !quote) continue
    const [token0, token1] = sortPair(address, quote)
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

async function addLaunchPools(api, hooks) {
  const tokens = await fetchGraduatedTokens(api.chain)
  await addUniV4PoolReserves({ api, pools: candidatePools(tokens, hooks), stateView: chainConfig[api.chain].stateView })
  // launchpads count the quote side only, never the launched token
  tokens.forEach(({ address }) => api.removeTokenBalance(address))
}

async function baseTvl(api) {
  // 1. Escrowed stock collateral and standing USDC bids in CoveredCallsV2
  const tokensAndOwners = [
    [BASE_AMZNC, BASE_COVERED_CALLS_AMZN],
    [BASE_USDC, BASE_COVERED_CALLS_AMZN],
  ]

  // 2. Stock collateral held in Isolated After-Hours ExposureSeriesV1 contracts
  const series = await fetchExposureSeries()
  series.forEach(({ address, stock }) => { if (address && stock) tokensAndOwners.push([stock, address]) })

  await sumTokens2({ api, tokensAndOwners })

  // 3. Permanently locked Uniswap v4 pools carrying Autolaunch fee hooks (reserves read onchain via StateView)
  await addLaunchPools(api, BASE_HOOKS)
}

async function robinhoodTvl(api) {
  await addLaunchPools(api, ROBINHOOD_HOOKS)
}

// totalStaked only: the rest of the contract's REGENT is a team-funded reward pool the owner can sweep
async function baseStaking(api) {
  api.add(BASE_REGENT, await api.call({ target: BASE_REGENT_STAKING, abi: 'uint256:totalStaked' }))
}

module.exports = {
  doublecounted: true,
  methodology:
    'TVL counts the stock side of graduated Autolaunch launch pools: each launch raise is locked permanently in a Uniswap v4 pool carrying a Regents fee hook on Base and Robinhood Chain. Launched tokens are not counted. Pools are listed from the Regents API and their reserves are rebuilt on chain via StateView. Base TVL also counts AMZNc and USDC escrowed in CoveredCallsV2 and AMZNc collateral in Isolated After-Hours ExposureSeriesV1 vaults. Staking counts REGENT staked in the Regents revenue staking contract, not its reward pool. The pools are also counted by Uniswap v4, so the listing is marked doublecounted.',
  start: '2026-09-22',
  base: {
    tvl: baseTvl,
    staking: baseStaking,
  },
  robinhood: {
    tvl: robinhoodTvl,
  },
}
