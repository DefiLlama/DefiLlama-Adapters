const ADDRESSES = require('../helper/coreAssets.json')

const chain = 'qom_chain'
const ROUTER = '0x6d114d36F04941dCf5dD26445AB975bf7A4f1A34'
// QomSwap's two pools (both listed by the factory): Q/QOMX and QSWAP/QOMX.
// QSWAP (0x167B8EEa92BCC02ccb386647A02F59AfeE8066AC, 18 decimals) has no DefiLlama price, so it is deliberately
// not in coreAssets/PRICE_KEY: the QSWAP/QOMX pool is valued as 2x its QOMX side.
const POOLS = [
  '0x53578385cAb6BA7563F8BB493C1D4bfB63b5bc7B', // Q/QOMX
  '0x675dA1EE22e309F0541F89fdC975618B9149baAc', // QSWAP/QOMX
].map(i => i.toLowerCase())
const { QOMX, Q } = ADDRESSES[chain]

// QOM has no DefiLlama price feed of its own yet, so the base assets are priced through mapped keys:
// QOMX (ERC-20) -> QOMX on BSC (DefiLlama prices it; coingecko:qom-x is not in the price API), Q (USD stablecoin, 6 decimals) -> $1
const PRICE_KEY = {
  [QOMX.toLowerCase()]: 'bsc:0xc9e127bfca0b16c276444fdc9600ee876281a831',
  [Q.toLowerCase()]: 'coingecko:tether',
}

async function tvl(api) {
  const factory = await api.call({ target: ROUTER, abi: 'address:factory' })
  const pairs = await api.fetchList({ lengthAbi: 'allPairsLength', itemAbi: 'allPairs', target: factory })
  const [token0s, token1s, reserves] = await Promise.all([
    api.multiCall({ abi: 'address:token0', calls: pairs }),
    api.multiCall({ abi: 'address:token1', calls: pairs }),
    api.multiCall({ abi: 'function getReserves() view returns (uint112 _reserve0, uint112 _reserve1, uint32 _blockTimestampLast)', calls: pairs }),
  ])
  const found = pairs.map(i => i.toLowerCase())
  POOLS.forEach(p => { if (!found.includes(p)) throw new Error('expected QomSwap pool missing from factory: ' + p) })
  pairs.forEach((_, i) => {
    const t0 = token0s[i].toLowerCase(), t1 = token1s[i].toLowerCase()
    const r0 = reserves[i]._reserve0, r1 = reserves[i]._reserve1
    // value each priced side; if only one side is priced, value the pair as 2x that side
    const p0 = PRICE_KEY[t0], p1 = PRICE_KEY[t1]
    if (p0 && p1) { addPriced(api, t0, r0); addPriced(api, t1, r1) }
    else if (p0) addPriced(api, t0, r0, 2n)
    else if (p1) addPriced(api, t1, r1, 2n)
  })
}

function addPriced(api, token, reserve, mult = 1n) {
  const raw = BigInt(reserve) * mult
  // bsc:<QOMX> keys take raw 18-decimal units; coingecko:tether takes whole dollars (Q has 6 decimals)
  if (token === Q.toLowerCase()) api.add(PRICE_KEY[token], Number(raw) / 1e6, { skipChain: true })
  else api.add(PRICE_KEY[token], raw.toString(), { skipChain: true })
}

module.exports = {
  methodology: 'TVL is the value of tokens held in QomSwap (Uniswap V2 fork) liquidity pairs on QOM, read on-chain from the factory returned by router.factory(). Pairs with a priced base asset (QOMX or Q) are valued from those reserves; if only one side is a base asset the pair is valued as 2x that side. The two pools are Q/QOMX and QSWAP/QOMX; QSWAP is unpriced, so the QSWAP/QOMX pool counts as 2x its QOMX side.',
  [chain]: { tvl },
}
