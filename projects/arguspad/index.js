const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokens2 } = require('../helper/unwrapLPs')
const { getCache, setCache } = require('../helper/cache')
const { getSqrtPriceX96AtTick } = require('../helper/utils/tick')
const { getCreateAddress, keccak256, AbiCoder } = require('ethers')

// Argus (argus.world) launches a tax token and seeds a single concentrated-liquidity position with
// the whole supply. The LP NFT is minted to a locker clone created for that launch, and the locker
// has no withdrawal path, so the position is permanently locked. The live generations use Uniswap
// v4; two retired generations used Uniswap v3.
const POSITION_MANAGER_V4 = '0x6049c9a0e26405C0985f9E3685C87d0aE917f82B'
const STATE_VIEW = '0xF3334192D15450CdD385c8B70e03f9A6bD9E673b'
const POSITION_MANAGER_V3 = '0x39654A85A4C05127f5Fd6ED22CAeC077A0fB1377'

// The assets a launch can be quoted in. The other side of every position is the launch token, which
// is deliberately not counted - see the methodology note below. Append only: the position cache
// stores an index into this list.
const QUOTE_ASSETS = [
  ADDRESSES.arc.USDC,
  ADDRESSES.arc.EURC,
  ADDRESSES.arc.WETH,
  ADDRESSES.arc.cirBTC,
  '0xeCe5cA8bf9220718E5727754026757512212cb3c', // ARGUS
  '0x0BFFa97f774824e9dA843699aEDd2835cb1b8022', // ARCASH
  '0x178b01f61CBeA1D2a5581Fe1621Be607835EC349', // XAUM
  '0xbBe6aAB0Ed76e90AeA0d1cd978EC231c8AdCDF8b', // GBPA
]
const QUOTE_SET = new Set(QUOTE_ASSETS.map(i => i.toLowerCase()))

// Every Portal that has carried a launch. Later v4 Portals append fields to the launch struct, but
// positionId sits at the same offset in all of them, so one ABI reads every v4 generation.
const PORTALS = {
  v4: [
    '0xB021Be536808f551b31789422Fd28a6c9c6e97Da',
    '0xA5628A11c412596E1f63b75a2C0284F843C549d6',
    '0x07a688a001f416cC433c68Ff56Aa26bC5131Cc6E',
    '0xa36c443A797771Df82533B8B4A86F0AFfd970862',
    '0x7A17Ab0106C46C0be30623F3EB7F299CC0058338',
  ],
  v3: [
    '0xBed9880A0ba12722ba4b8791c0B6F8c74338246C',
    '0x0F1C7Cb26D6cD36BD4189E41947658b39437587A',
  ],
}

const LAUNCH_ABI = {
  v4: 'function launches(address) view returns (address creator, int24 tickStart, bool tokenIsToken0, address locker, address hook, address splitter, uint16 buyTaxBps, uint16 sellTaxBps, uint256 positionId)',
  v3: 'function launches(address) view returns (address creator, int24 tickStart, int24 tickBond, bool tokenIsToken0, bool bonded, address pool, address processor, address tracker, address locker, uint256 positionId)',
}

const PAGE_SIZE = 500

// Portal 8 (ArgusV5Portal), live since block 22251798 and still taking launches. Its launch is
// the same locked single-sided Uniswap v4 position, minted to a locker made for that launch, but the
// Portal keeps no token list - there is no tokenCount() or getTokens(), only launchCount() and a
// different 7-field launches(token) - so it is enumerated another way. Every Portal 8 launch deploys
// its token, escrow and locker through one parts factory, three of its nonces per launch (token,
// then escrow by CREATE2, then locker), so each launched token is a CREATE address of the factory:
// candidates are derived from its nonces and a candidate counts only if Portal 8's own
// launches(token) names a hook for it. The factory is permissionless, so anything else it deploys
// is simply not in the registry. launchCount() is the stopping rule, so the enumeration is complete
// by construction or it throws.
const PORTAL_8 = '0xeed7559B8A6ABf64427dc41Cb5cc6400109C5D93'
const PORTAL_8_PARTS_FACTORY = '0xD969062076F75fbC4fd0195561501dC13eF87C72'
const PORTAL_8_LAUNCH_ABI = 'function launches(address token) view returns (address hook, address escrow, address locker, uint256 positionId, int24 tickStart, int24 tickBond, bool tokenIsToken0)'
const NULL_ADDRESS = ADDRESSES.null

// The newest launch contract (ArgusV6Portal), live since block 30794299 and where new launches go. It
// keeps an indexed list - launchCount() and tokenAt(i) - and a 9-field launches(token) record that
// names the launch's LP NFT, which is the same kind of locked Uniswap v4 position as above.
const PORTAL_9 = '0x4B3E00D773BF865804acDb956aFB5993285d50EB'
const PORTAL_9_LAUNCH_ABI = 'function launches(address token) view returns (address hook, address escrow, address locker, address quote, bytes32 poolId, uint256 positionId, int24 tickStart, int24 tickBond, bool tokenIsToken0)'

// Deployment block of every Portal. The Portals were deployed over three weeks, so a run at a past
// block skips the ones that did not exist yet instead of calling them.
const DEPLOY_BLOCKS = {
  '0x0F1C7Cb26D6cD36BD4189E41947658b39437587A': 18817867,
  '0xBed9880A0ba12722ba4b8791c0B6F8c74338246C': 19056397,
  '0x7A17Ab0106C46C0be30623F3EB7F299CC0058338': 19674154,
  '0xa36c443A797771Df82533B8B4A86F0AFfd970862': 19690658,
  '0x07a688a001f416cC433c68Ff56Aa26bC5131Cc6E': 20081606,
  '0xA5628A11c412596E1f63b75a2C0284F843C549d6': 20240260,
  '0xB021Be536808f551b31789422Fd28a6c9c6e97Da': 20395275,
  [PORTAL_8]: 22251798,
  [PORTAL_9]: 30794299,
}

// Registry size of each Portal, 0 for a Portal not yet deployed at the block.
async function registrySizes(api, portals, getter) {
  // api.block is only resolved from the timestamp inside the first call, so resolve it before filtering
  const block = await api.getBlock()
  const live = portals.filter(portal => block >= DEPLOY_BLOCKS[portal])
  const sizes = await api.multiCall({ abi: `uint256:${getter}`, calls: live })
  return portals.map(portal => live.includes(portal) ? +sizes[live.indexOf(portal)] : 0)
}

// Cached as [token, positionId, factory nonce], in nonce order, which is launch order. A run at a
// past block uses the first launchCount() entries; the next scan starts after the last known launch.
async function getPortal8Launches(api, cache, count) {
  const key = PORTAL_8.toLowerCase()
  const known = cache[key] ?? []
  let updated = false
  let nonce = known.length ? known[known.length - 1][2] + 1 : 1 // a contract's first CREATE uses nonce 1
  let scanned = 0
  while (known.length < count) {
    // three factory nonces per launch; anything else the factory deployed only lengthens the scan
    const nonces = Array.from({ length: 3 * (count - known.length) + 2 }, (_, i) => nonce + i)
    const candidates = nonces.map(n => getCreateAddress({ from: PORTAL_8_PARTS_FACTORY, nonce: n }).toLowerCase())
    const records = await api.multiCall({ target: PORTAL_8, abi: PORTAL_8_LAUNCH_ABI, calls: candidates })
    records.forEach((record, i) => {
      if (record.hook.toLowerCase() === NULL_ADDRESS) return
      known.push([candidates[i], String(record.positionId), nonces[i]])
      updated = true
    })
    nonce = nonces[nonces.length - 1] + 1
    scanned += nonces.length
    if (known.length < count && scanned > 3 * count + 10000) throw new Error(`arguspad: found ${known.length} of Portal 8's ${count} launches in ${scanned} parts-factory nonces`)
  }
  cache[key] = known
  return { launches: known.slice(0, count).map(([token, positionId]) => [token, positionId]), updated }
}

// Cached as [token, positionId] in launch order, like the older Portals' lists; tokenAt(i) is the index.
async function getPortal9Launches(api, cache, count) {
  const key = PORTAL_9.toLowerCase()
  const known = cache[key] ?? []
  if (known.length >= count) return { launches: known.slice(0, count), updated: false }
  const indexes = Array.from({ length: count - known.length }, (_, i) => known.length + i)
  const tokens = await api.multiCall({ target: PORTAL_9, abi: 'function tokenAt(uint256 i) view returns (address)', calls: indexes })
  const records = await api.multiCall({ target: PORTAL_9, abi: PORTAL_9_LAUNCH_ABI, calls: tokens })
  tokens.forEach((token, i) => known.push([token.toLowerCase(), String(records[i].positionId)]))
  cache[key] = known
  return { launches: known.slice(0, count), updated: true }
}

// Each Portal's registry is append-only, so the cached [token, positionId] list is always a prefix
// of it: only launches past the cached length are read, and a run at a past block uses the first
// tokenCount() entries.
async function getLaunches(api) {
  const cache = await getCache('arguspad', api.chain)
  const portals = [...PORTALS.v4.map(p => [p, 'v4']), ...PORTALS.v3.map(p => [p, 'v3'])]
  const counts = await registrySizes(api, portals.map(([p]) => p), 'tokenCount')
  const [portal8Count, portal9Count] = await registrySizes(api, [PORTAL_8, PORTAL_9], 'launchCount')
  let updated = false
  const launches = { v3: [], v4: [] }

  for (const [i, [portal, version]] of portals.entries()) {
    const key = portal.toLowerCase()
    const known = cache[key] ?? []
    const count = counts[i]
    if (known.length < count) {
      const pages = []
      for (let offset = known.length; offset < count; offset += PAGE_SIZE) pages.push([offset, Math.min(PAGE_SIZE, count - offset)])
      // getTokens reads one cold slot per token, so pages are chunked well below the eth_call gas cap
      const tokens = (await api.multiCall({ target: portal, abi: 'function getTokens(uint256 offset, uint256 limit) view returns (address[])', calls: pages.map(params => ({ params })), chunkSize: 10 })).flat()
      const info = await api.multiCall({ target: portal, abi: LAUNCH_ABI[version], calls: tokens })
      tokens.forEach((token, j) => known.push([token.toLowerCase(), String(info[j].positionId)]))
      cache[key] = known
      updated = true
    }
    launches[version] = launches[version].concat(known.slice(0, count))
  }

  const portal8 = await getPortal8Launches(api, cache, portal8Count)
  launches.v4 = launches.v4.concat(portal8.launches)
  updated = updated || portal8.updated

  const portal9 = await getPortal9Launches(api, cache, portal9Count)
  launches.v4 = launches.v4.concat(portal9.launches)
  updated = updated || portal9.updated

  if (updated) await setCache('arguspad', api.chain, cache)
  return launches
}

// There are ~190k v4 launches, each with its own pool, so reading pool key, liquidity and price for
// every one on every run cost ~11.5k eth_calls. Two things cut that down:
//  - a locked position never changes: its pool, tick range and liquidity are read once and cached,
//    leaving one getSlot0 per position;
//  - most launches never trade, and a position whose pool price has not left its starting edge holds
//    no quote asset at all. Those are re-checked once a week instead of every run, so the quote side
//    of a launch that gets its first buy can be missing for up to a week.
// Cached per positionId as [poolId, quote asset index (-1: the other side is not a quote asset), quote
// is token0 (1/0), tickLower, tickUpper, liquidity, time it was last seen holding no quote (0: holds
// some), the other side's address]. The address was added with GBPA; an older entry without it that
// recorded "not a quote asset" is read again once, because its other side may be GBPA.
const V4_POSITIONS_CACHE_KEY = 'arc-v4-positions'
const NOT_QUOTE = -1
const DORMANT_RECHECK_SECONDS = 7 * 24 * 3600
const V4_ABI = {
  poolAndPositionInfo: 'function getPoolAndPositionInfo(uint256 tokenId) view returns ((address token0, address token1, uint24 fee, int24 tickSpacing, address hook), uint256 info)',
  positionLiquidity: 'function getPositionLiquidity(uint256 tokenId) view returns (uint128 liquidity)',
  slot0: 'function getSlot0(bytes32 poolId) view returns (uint160 sqrtPriceX96, int24 tick, uint24 protocolFee, uint24 lpFee)',
}
const toInt24 = value => (value & 0x800000) ? value - (1 << 24) : value

async function addV4Positions(api, launches) {
  const cache = await getCache('arguspad', V4_POSITIONS_CACHE_KEY)
  const now = Math.floor(Date.now() / 1000)
  // dormancy is what is true now, so a run at a past block prices every position and records nothing
  const isCurrentRun = !api.timestamp || api.timestamp > now - 3600
  let updated = false

  const missing = launches.filter(([, positionId]) => !cache[positionId] || (cache[positionId][1] === NOT_QUOTE && cache[positionId].length < 8))
  if (missing.length) {
    const ids = missing.map(([, positionId]) => positionId)
    const infos = await api.multiCall({ target: POSITION_MANAGER_V4, abi: V4_ABI.poolAndPositionInfo, calls: ids, permitFailure: true })
    const liquidities = await api.multiCall({ target: POSITION_MANAGER_V4, abi: V4_ABI.positionLiquidity, calls: ids, permitFailure: true })
    missing.forEach(([token, positionId], i) => {
      if (!infos[i] || liquidities[i] == null) return
      const [key, packed] = infos[i]
      const poolId = keccak256(AbiCoder.defaultAbiCoder().encode(['address', 'address', 'uint24', 'int24', 'address'], [key.token0, key.token1, key.fee, key.tickSpacing, key.hook]))
      const info = BigInt(packed)
      // only the side that is not the launch token can count, and only when it is a quote asset. This also covers
      // ARGUS and ARCASH, which were themselves launched here: their own token is the excluded launch side.
      const tokenIsToken0 = key.token0.toLowerCase() === token
      const other = (tokenIsToken0 ? key.token1 : key.token0).toLowerCase()
      const quoteIndex = QUOTE_ASSETS.findIndex(asset => asset.toLowerCase() === other)
      cache[positionId] = [poolId, quoteIndex, tokenIsToken0 ? 0 : 1, toInt24(Number((info >> 8n) & 0xFFFFFFn)), toInt24(Number((info >> 32n) & 0xFFFFFFn)), String(liquidities[i]), 0, other]
      updated = true
    })
  }

  const toPrice = []
  for (const [, positionId] of launches) {
    const record = cache[positionId]
    if (!record || record[1] === NOT_QUOTE) continue
    if (isCurrentRun && record[6] && now - record[6] < DORMANT_RECHECK_SECONDS) continue
    toPrice.push(record)
  }

  const slots = await api.multiCall({ target: STATE_VIEW, abi: V4_ABI.slot0, calls: toPrice.map(record => record[0]), permitFailure: true })
  toPrice.forEach((record, i) => {
    if (!slots[i]) return
    const [, quoteIndex, quoteIsToken0, tickLower, tickUpper, liquidity, dormantSince] = record
    // same valuation as the shared v4 helper: priced from sqrtPriceX96 with exact tick edges
    const sp = Number(slots[i].sqrtPriceX96) / 2 ** 96
    const sa = Number(getSqrtPriceX96AtTick(tickLower)) / 2 ** 96
    const sb = Number(getSqrtPriceX96AtTick(tickUpper)) / 2 ** 96
    let amount0 = 0
    let amount1 = 0
    if (sp <= sa) amount0 = liquidity * (sb - sa) / (sa * sb)
    else if (sp < sb) {
      amount0 = liquidity * (sb - sp) / (sp * sb)
      amount1 = liquidity * (sp - sa)
    } else amount1 = liquidity * (sb - sa)

    const quoteAmount = quoteIsToken0 ? amount0 : amount1
    if (quoteAmount > 0) api.add(QUOTE_ASSETS[quoteIndex], quoteAmount)
    if (!isCurrentRun) return
    // first-time dormant positions get a random age so the weekly re-checks spread across runs
    const nextDormantSince = quoteAmount > 0 ? 0 : dormantSince ? now : now - Math.floor(Math.random() * DORMANT_RECHECK_SECONDS)
    if (nextDormantSince !== dormantSince) {
      record[6] = nextDormantSince
      updated = true
    }
  })

  if (updated) await setCache('arguspad', V4_POSITIONS_CACHE_KEY, cache)
}

async function tvl(api) {
  const launches = await getLaunches(api)
  await addV4Positions(api, launches.v4)

  // The 59 retired v3 positions go through the shared helper. ARGUS and ARCASH were themselves launched
  // on Argus, so their own positions are summed with the launch token blacklisted; every other
  // position only has its quote side whitelisted.
  const groups = {}
  for (const [token, positionId] of launches.v3) {
    const self = QUOTE_SET.has(token) ? token : ''
    groups[self] = groups[self] ?? []
    groups[self].push(positionId)
  }

  for (const [self, positionIds] of Object.entries(groups))
    await sumTokens2({ api, uniV3WhitelistedTokens: QUOTE_ASSETS, blacklistedTokens: self ? [self] : [], uniV3ExtraConfig: { nftAddress: POSITION_MANAGER_V3, positionIds } })
}

module.exports = {
  methodology: "TVL is the quote-asset side of the permanently locked liquidity behind every Argus launch. Each launch seeds one concentrated-liquidity position with its whole supply - on Uniswap v4, or Uniswap v3 for the earliest launches - and the LP NFT is held by a locker with no withdrawal path. Launches are enumerated from the on-chain registry of every Argus launch contract, and each position is valued from its tick range and the pool's current price. Only the quote side is counted: USDC, EURC, WETH, cirBTC, XAUM, GBPA, ARGUS and ARCASH. The launched token on the other side of each position is excluded, because its main market is the pool the launch itself seeded and pricing it there would make TVL reflexive. Uncollected trading fees, fee balances waiting in per-launch contracts and launched tokens bought and locked by a launch's fee split are also excluded. Marked doublecounted because the positions sit in Uniswap's contracts on Arc and are already inside Uniswap's TVL there.",
  doublecounted: true,
  arc: { tvl },
}
