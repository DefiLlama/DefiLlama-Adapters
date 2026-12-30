const sdk = require('@defillama/sdk')
const { sumTokens2 } = require('../helper/unwrapLPs')

const LAUNCHER = '0x050aCFbaeb27c4101f38A1e662782b58fE1be6A5'
const HOOK = '0x4f6F8C83C1b238e58299777CE7E55eeF4e3A6aeC'
const LIFE_POOL = '0x1bDa44F8EB752a62ebd896Df6469206E3F0FEA28'
// The V3 Position Lockers that hold each Graduated Pool position for good, and RocketSwap V3's position manager.
const V3_LOCKERS = ['0x0Cf56557FbbFa1D86587C07Da9C27884b1c44224', '0x3c695c73359f0284EBDa03a52fA399584716f3Bb', '0xbDA88A1190824CAD76b4b42D268d72827958E13B']
const ROCKETSWAP_V3_NFT = '0xE267553afb64BF1c126b35Bce57a656E8D0fd793'

const OFT = '0x90ba17416946622b37a833580aaebb2512558858'
const DAI = '0x83fd06f0846d9d90b3016bf670efe2e0b11cde14' // ERC-20 mirror of gasDAI, Anubis's gas token
const OFT_COINGECKO_ID = 'off-the-feed-token'
// DefiLlama has a CoinGecko price for $OFT from 2026-12-26; before it, $OFT is valued in DAI at the reserves of the
// $OFT/DAI RocketSwap V2 pair (token0 = DAI, token1 = $OFT).
const CG_PRICE_START = 1798329600 // 2026-12-27 00:00 UTC
const OFT_DAI_PAIR = '0x5d064ebe2d7f46a11f4e238b75cb9588eb8120b1'
const QUOTES = [OFT, DAI] // the test Quote Token (VEDTFO) is left out

// Status: 0 None, 1 Curve, 2 Locked, 3 Graduated
const STATUS_CURVE = 1
const STATUS_LOCKED = 2

const BATCH = 100

async function tvl(api) {
  let oftInDai // [daiReserve, oftReserve], set only before CG_PRICE_START
  if (api.timestamp < CG_PRICE_START) {
    const { _reserve0, _reserve1 } = await api.call({ target: OFT_DAI_PAIR, abi: 'function getReserves() view returns (uint112 _reserve0, uint112 _reserve1, uint32 _blockTimestampLast)' })
    oftInDai = [BigInt(_reserve0), BigInt(_reserve1)]
  }
  const addQuote = (quote, amount) => {
    if (quote !== OFT) api.add(quote, amount)
    else if (oftInDai) api.add(DAI, BigInt(amount) * oftInDai[0] / oftInDai[1])
    else api.addCGToken(OFT_COINGECKO_ID, Number(amount) / 1e18)
  }

  // Every Launched Token, from the launcher's public `allTokens` array (it has no length getter).
  const launched = []
  for (let start = 0; ; start += BATCH) {
    const calls = Array.from({ length: BATCH }, (_, i) => start + i)
    const batch = await api.multiCall({ target: LAUNCHER, abi: 'function allTokens(uint256) view returns (address)', calls, permitFailure: true })
    const found = batch.filter(Boolean)
    launched.push(...found)
    if (found.length < BATCH) break
  }
  const quotes = await api.multiCall({ target: LAUNCHER, abi: 'function quoteOf(address) view returns (address)', calls: launched })
  const tokens = launched
    .map((token, i) => ({ token, quote: quotes[i].toLowerCase() }))
    .filter(({ quote }) => QUOTES.includes(quote))

  // Quote raised on the bonding curve, held in the token's Curve Pool until Graduation.
  const statuses = await api.multiCall({ target: HOOK, abi: 'function statusOf(address) view returns (uint8)', calls: tokens.map(t => t.token) })
  const onCurve = tokens.filter((_, i) => [STATUS_CURVE, STATUS_LOCKED].includes(Number(statuses[i])))
  const raised = await api.multiCall({ target: HOOK, abi: 'function raisedOf(address) view returns (uint256)', calls: onCurve.map(t => t.token) })
  onCurve.forEach(({ quote }, i) => addQuote(quote, raised[i]))

  // Life Pools: per-token reserves that fund a token's rescue.
  const lifePool = await api.multiCall({ abi: 'erc20:balanceOf', calls: QUOTES.map(target => ({ target, params: [LIFE_POOL] })) })
  QUOTES.forEach((quote, i) => addQuote(quote, lifePool[i]))

  // Graduated Pools: the Quote Token side of oft.fun's locked RocketSwap V3 positions (Launched Tokens are not counted).
  const graduated = new sdk.ChainApi({ chain: api.chain, block: api.block, timestamp: api.timestamp })
  await sumTokens2({
    api: graduated,
    uniV3nftsAndOwners: V3_LOCKERS.map(locker => [ROCKETSWAP_V3_NFT, locker]),
    uniV3WhitelistedTokens: QUOTES,
  })
  for (const [key, amount] of Object.entries(graduated.getBalances())) {
    const quote = key.split(':').pop().toLowerCase()
    if (QUOTES.includes(quote)) addQuote(quote, amount)
  }
}

module.exports = {
  start: '2026-12-18',
  doublecounted: true, // Graduated Pool liquidity is also counted by RocketSwap V3
  methodology: 'Counts the Quote Token ($OFT or DAI) raised on every bonding curve that has not graduated yet, the Life Pool reserves that fund token rescues, and the Quote Token side of the Graduation liquidity oft.fun locks for good in RocketSwap V3 pools (also counted by RocketSwap V3). Excludes Launched Tokens, creator and referral earnings not yet claimed, and fees waiting in the FeeRouter.',
  anubi: { tvl },
}
