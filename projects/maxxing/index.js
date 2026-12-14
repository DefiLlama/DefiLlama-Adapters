const { sumTokens2 } = require('../helper/unwrapLPs')
const { nullAddress } = require('../helper/tokenMapping')
const { ethers } = require('ethers')

// MAXXING (https://maxxing.ad): a token launchpad on Uniswap v4. Each launch puts the coin's whole supply into one locked
// Uniswap v4 position owned by MAXXING's v4 adapter, paired with a quote coin (the chain's native coin or a stablecoin);
// buyers' quote coins accumulate in that position. Each market's fee module holds the creator fees owed to holders and creators.
// Contracts (same addresses on every chain): https://github.com/maxxingdotad/maxxing-contracts
const MARKET_CORE = '0x723B26DA2e01077f6e6696467E356773951BfbCD'

const config = {
  ethereum: { poolManager: '0x000000000004444c5dc75cB358380D2e3dE08A90' },
  base: { poolManager: '0x498581fF718922c3f8e6A244956aF099B2652b2b' },
  bsc: { poolManager: '0x28e2Ea090877bF75740558f6BFB36A5ffeE9e9dF' },
  polygon: { poolManager: '0x67366782805870060151383F4BbFF9daB53e5cD6' },
  avax: { poolManager: '0x06380C0e0912312B5150364B9DC4542BA0DbBc85' },
  monad: { poolManager: '0x188d586Ddcf52439676Ca21A244753fA19F9Ea8e' },
  hyperliquid: { poolManager: '0x12D4Fd9C5DeDd00ab8a0bCe2CF0167bbf94b6B1F' },
  elysium: { poolManager: '0xE2e105d3F7209A9DA11f83cCf3E7398a753823F1' },
  robinhood: { poolManager: '0x8366a39CC670B4001A1121B8F6A443A643e40951' },
  arc: { poolManager: '0x8366a39CC670B4001A1121B8F6A443A643e40951' },
  ink: { poolManager: '0x360E68faCcca8cA495c1B759Fd9EEe466db9FB32' },
  wc: { poolManager: '0xb1860D529182ac3BC1F51Fa2ABd56662b7D13f33' },
}

const abi = {
  marketCount: 'function marketCount() view returns (uint256)',
  marketAt: 'function marketAt(uint256 index) view returns (address)',
  market: 'function market(address token) view returns (tuple(address token, uint64 launchTimestamp, uint16 protocolFeeBps, address quote, uint16 projectFeeBps, uint64 launchBlock, address adapter, uint96 startingMarketCapUsd, address creator, address module, address marketHook, bytes32 marketId, bytes32 typeId, uint256 startCap))',
  marketLiquidity: 'function marketLiquidity(address token) view returns (tuple(address quote, bool tokenIsCurrency0, bytes32 marketId, tuple(int24 lower, int24 upper, uint128 liquidity) launch))',
  extsload: 'function extsload(bytes32 slot) view returns (bytes32)',
}

const Q96 = 2 ** 96

// Storage slot of a pool's slot0 inside the PoolManager: keccak(poolId . uint256(6)).
const slot0Slot = (poolId) => ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(['bytes32', 'uint256'], [poolId, 6]))

// Token amounts a position (liquidity, tick range) holds at the live price. Float maths is precise enough for TVL.
function positionAmounts(sqrtPriceX96, tickLower, tickUpper, liquidity) {
  const L = Number(liquidity)
  if (!L) return [0, 0]
  let sA = Math.pow(1.0001, tickLower / 2) * Q96
  let sB = Math.pow(1.0001, tickUpper / 2) * Q96
  if (sA > sB) [sA, sB] = [sB, sA]
  const P = Math.min(Math.max(Number(sqrtPriceX96), sA), sB)
  return [Math.floor((L * Q96 * (sB - P)) / (sB * P)), Math.floor((L * (P - sA)) / Q96)]
}

async function tvl(api) {
  const { poolManager } = config[api.chain]
  const count = await api.call({ abi: abi.marketCount, target: MARKET_CORE })
  if (!Number(count)) return {}
  const tokens = await api.multiCall({ abi: abi.marketAt, target: MARKET_CORE, calls: [...Array(Number(count)).keys()] })
  const markets = await api.multiCall({ abi: abi.market, target: MARKET_CORE, calls: tokens })
  const liquidity = await api.multiCall({ abi: abi.marketLiquidity, calls: markets.map((m, i) => ({ target: m.adapter, params: [tokens[i]] })) })
  const slot0s = await api.multiCall({ abi: abi.extsload, target: poolManager, calls: markets.map((m) => slot0Slot(m.marketId)) })

  // Quote coins in each market's locked launch position. The launched coins themselves are not counted.
  markets.forEach((m, i) => {
    const l = liquidity[i]
    if (!l || l.marketId === ethers.ZeroHash) return
    const sqrtPriceX96 = BigInt(slot0s[i]) & ((1n << 160n) - 1n)
    if (!sqrtPriceX96) return
    const [amount0, amount1] = positionAmounts(sqrtPriceX96, Number(l.launch.lower), Number(l.launch.upper), l.launch.liquidity)
    const quote = m.quote === nullAddress ? nullAddress : m.quote
    api.add(quote, l.tokenIsCurrency0 ? amount1 : amount0)
  })

  // Quote coins held by each market's fee module: holder rewards and creator fees not yet paid out.
  const tokensAndOwners = markets.filter((m) => m.module !== nullAddress).map((m) => [m.quote, m.module])
  return sumTokens2({ api, tokensAndOwners })
}

Object.keys(config).forEach((chain) => {
  module.exports[chain] = { tvl }
})

module.exports.methodology = 'TVL is the quote coins (native coins and stablecoins) in every MAXXING market: what buyers have paid into each launch\'s locked Uniswap v4 position, valued from the position\'s liquidity at the pool\'s live price, plus the holder rewards and creator fees each market\'s fee module holds until paid out. Markets are listed from MarketCore on each chain. The launched coins themselves are not counted.'
// The positions sit in the shared Uniswap v4 PoolManager, which the uniswap-v4 adapter also counts.
module.exports.doublecounted = true
