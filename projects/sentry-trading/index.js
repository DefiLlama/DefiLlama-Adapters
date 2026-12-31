const { getLogs2 } = require('../helper/cache/getLogs')
const { sumTokens2 } = require('../helper/unwrapLPs')
const ADDRESSES = require('../helper/coreAssets.json')
const { baseReserve } = require('./positionMath')

// Count only the base-side liquidity of the launch pools.
//
//   v3 — the original factory. LP is a Uniswap V3 NFT locked in the
//        factory; the pool contract itself custodies the tokens, so the
//        pool balances are the TVL.
//   v4 — Uniswap V4 has no per-pool contract and no
//        LP NFT: every pool's funds sit commingled in the PoolManager
//        singleton and the position is a mapping entry owned by the
//        factory (older launches) or the immutable SentryLPVault (current
//        launches). Pool balances therefore cannot be read directly, so
//        each position's reserves are derived from its liquidity, tick
//        range, and the pool's current price.
//   v5 — on Ink, the Calamari vault permanently locks one initial
//        position per launch. The vault publishes its range and liquidity.

const CONFIG = {
  robinhood: {
    // [factory, first block] — PoolInitialized(pool, token)
    v3Factories: [['0x9e8f6f8214b01Fd4Cf1d73FB1fb7cf9f811036Cb', 1431636]],
    // [factory, first block] — TokenDeployed(token, name, symbol, creator, poolId)
    v4Factories: [
      ['0x472286b7d5c1b2a3ce1132ef73d3bccf446c5cc1', 12274076], // WETH bases
      ['0xd0A93885a387e3a8a14dd82776CF9104a3676b3A', 13991230], // tokenized-stock bases
    ],
    stateView: '0xF3334192D15450CdD385c8B70e03f9A6bD9E673b',
    vault: '0x0F0E601041Ec765B8bAB8c166840E291253F2Df0',
    weth: ADDRESSES.robinhood.WETH,
  },
  ink: {
    v3Factories: [
      ['0xDc37e11B68052d1539fa23386eE58Ac444bf5BE1', 39943151],
      ['0x733733E8eAbB94832847AbF0E0EeD6031c3EB2E4', 40126112], // agent launches
    ],
    v4Factories: [['0xcF44b151aee1Ef69677f24cadED4d2d61b0D45BD', 52014353]],
    stateView: '0x76fd297e2d437cd7f76d50f01afe6160f86e9990',
    vault: '0x86585D4474C78c1C0fA1f8771682E9aD020787eC',
    weth: ADDRESSES.ink.WETH,
    // https://www.sentry.trading/guide#chains-contracts
    v5: {
      fromBlock: 63876573,
      factory: '0x802eE2D4fD825075CA133d406214905033504314',
      vault: '0x2F89839ef8b4C930aC70f3Faf9dE37deCFd1D4Aa',
      stateView: '0x9Bf3f07e41e05D658248467760C745E278EF6211',
    },
    sentry: '0x33Fff28D963ecD1aF7BFcfFD271B688a137D46B8',
    staking: '0x99E618E0e55946ee071F1945F604460ed0e1ea90',
    stakingBlock: 64477259,
  },
}

const ABI = {
  poolInitialized: 'event PoolInitialized(address indexed pool, address indexed token)',
  tokenDeployedV4: 'event TokenDeployed(address indexed token, string name, string symbol, address indexed creator, bytes32 indexed poolId)',
  launched: 'event Launched(address indexed token, address indexed creator, address indexed base, bytes32 id)',
  locked: 'event Locked(address indexed token, int24 lower, int24 upper, uint128 liquidity, uint256 deposited)',
  launches: 'function launches(address) view returns (address baseToken, address creator, address hook, int24 tickLower, int24 tickUpper)',
  getSlot0: 'function getSlot0(bytes32 poolId) view returns (uint160 sqrtPriceX96, int24 tick, uint24 protocolFee, uint24 lpFee)',
  getPositionInfo: 'function getPositionInfo(bytes32 poolId, address owner, int24 tickLower, int24 tickUpper, bytes32 salt) view returns (uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128)',
}

// Sentry mints v4 liquidity with a zero salt, so a position's key is just
// (owner, tickLower, tickUpper); getPositionInfo hashes it on-chain.
const ZERO_SALT = '0x' + '0'.repeat(64)

async function v3Tvl(api, config) {
  const block = await api.getBlock()
  const ownerTokens = []
  for (const [factory, fromBlock] of config.v3Factories) {
    if (block < fromBlock) continue
    const logs = await getLogs2({
      api,
      target: factory,
      eventAbi: ABI.poolInitialized,
      fromBlock,
    })
    for (const log of logs) {
      ownerTokens.push([[config.weth], log.pool])
    }
  }
  if (ownerTokens.length) await sumTokens2({ api, ownerTokens })
}

async function v4Tvl(api, config) {
  if (!config.v4Factories?.length) return
  const block = await api.getBlock()

  // 1. Enumerate launches. Each factory records its own pools, so the
  //    lookup below has to stay grouped by the factory that owns them.
  const launches = []
  for (const [factory, fromBlock] of config.v4Factories) {
    if (block < fromBlock) continue
    const logs = await getLogs2({
      api,
      target: factory,
      eventAbi: ABI.tokenDeployedV4,
      fromBlock,
    })
    for (const log of logs) launches.push({ factory, token: log.token, poolId: log.poolId })
  }
  if (!launches.length) return

  // 2. Base asset and tick range per launch.
  const info = await api.multiCall({
    abi: ABI.launches,
    calls: launches.map((l) => ({ target: l.factory, params: [l.token] })),
  })

  const live = []
  launches.forEach((l, i) => {
    const d = info[i]
    if (!d || !d.baseToken || d.baseToken === ADDRESSES.null) return
    live.push({ ...l, baseToken: d.baseToken, tickLower: Number(d.tickLower), tickUpper: Number(d.tickUpper) })
  })
  if (!live.length) return

  // 3. Current price/tick per pool.
  const slot0 = await api.multiCall({
    abi: ABI.getSlot0,
    target: config.stateView,
    calls: live.map((l) => ({ params: [l.poolId] })),
  })

  // 4. Position liquidity. Custody is the vault for current launches and the
  //    factory for older ones, so both owners are probed (a launch sits in one;
  //    the other reads 0). Sentry mints with a zero salt, so getPositionInfo
  //    derives the position key from (owner, ticks) on-chain.
  const ownerCalls = (owner) => live.map((l) => ({
    target: config.stateView,
    params: [l.poolId, owner(l), l.tickLower, l.tickUpper, ZERO_SALT],
  }))
  const [vaultLiq, factoryLiq] = await Promise.all([
    api.multiCall({ abi: ABI.getPositionInfo, calls: ownerCalls(() => config.vault) }),
    api.multiCall({ abi: ABI.getPositionInfo, calls: ownerCalls((l) => l.factory) }),
  ])

  // 5. Derive reserves. v4 orders currencies by address, exactly as v3 does.
  live.forEach((l, i) => {
    const s = slot0[i]
    if (!s || !s.sqrtPriceX96 || s.sqrtPriceX96 === '0') return

    const liquidity = BigInt(vaultLiq[i]?.liquidity || 0) + BigInt(factoryLiq[i]?.liquidity || 0)
    if (!liquidity) return

    const tokenIsCurrency0 = l.token.toLowerCase() < l.baseToken.toLowerCase()
    // slot0.tick is rounded down. Use sqrtPriceX96 directly, especially
    // near a range boundary where rounding can erase the small base reserve.
    const baseAmount = baseReserve(liquidity, BigInt(s.sqrtPriceX96), l.tickLower, l.tickUpper, tokenIsCurrency0)
    api.add(l.baseToken, baseAmount.toString())
  })
}

async function v5Tvl(api, { v5, sentry }, ownTokenPairs = false) {
  if (!v5) return
  const block = await api.getBlock()
  if (block < v5.fromBlock) return
  const { fromBlock, factory, vault, stateView } = v5
  // Keep SENTRY-denominated locked positions in pool2. Read each price only
  // in its own category, and never count the launched token side.
  const all = await getLogs2({ api, target: factory, eventAbi: ABI.launched, fromBlock })
  const launches = all.filter(({ base }) => (base.toLowerCase() === sentry.toLowerCase()) === ownTokenPairs)
  if (!launches.length) return

  // Locked is emitted by the vault and Launched by the factory in the same
  // transaction. Match on token rather than relying on RPC response order.
  const locks = await getLogs2({ api, target: vault, eventAbi: ABI.locked, fromBlock })
  const positions = new Map(locks.map(lock => [lock.token.toLowerCase(), lock]))
  const prices = await api.multiCall({
    target: stateView,
    abi: ABI.getSlot0,
    calls: launches.map(({ id }) => ({ params: [id] })),
  })

  launches.forEach(({ token, base }, i) => {
    const lock = positions.get(token.toLowerCase())
    if (!lock) throw new Error(`Missing Calamari vault lock for ${token}`)
    // The zero address is native ETH (currency0). A stock base can be on either side.
    const amount = baseReserve(BigInt(lock.liquidity), BigInt(prices[i].sqrtPriceX96),
      Number(lock.lower), Number(lock.upper), token.toLowerCase() < base.toLowerCase())
    api.add(base, amount.toString())
  })
}

async function staking(api) {
  const { staking, stakingBlock, sentry } = CONFIG.ink
  const block = await api.getBlock()
  if (block < stakingBlock) return
  // Principal only: duration-weighted balances and unclaimed ETH are not deposits.
  api.add(sentry, await api.call({ target: staking, abi: 'uint256:totalStaked' }))
}

async function tvl(api) {
  const config = CONFIG[api.chain]
  await v3Tvl(api, config)
  await v4Tvl(api, config)
  await v5Tvl(api, config)
}

module.exports = {
  methodology: "Counts the base assets in Sentry launch pools on Robinhood Chain and Ink. V3 uses pool WETH balances. V4 and Ink Calamari V5 use the factory or vault position's liquidity, tick range and current pool price. Pool2 reports the SENTRY side of locked V5 launch positions. Staking reports SENTRY principal in the Ink staking contract. Excludes launched tokens, treasury assets and the separate ETH/SENTRY pool.",
  doublecounted: true,
  robinhood: { tvl, start: '2026-07-02' },
  ink: { tvl, staking, pool2: api => v5Tvl(api, CONFIG.ink, true), start: '2026-03-13' },
}
