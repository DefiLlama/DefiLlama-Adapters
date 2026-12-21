const { getLogs2 } = require('../helper/cache/getLogs')
const { unwrapUniswapV4NFTs, unwrapSlipstreamNFT, sumTokens2 } = require('../helper/unwrapLPs')

// Doggy Diamondz Lockz: every lock is its own contract, created by a per-chain LockzFactory.
// TVL = Uniswap v3 / v4 and Aerodrome Slipstream positions held by position locks.
// vesting = ERC-20 balances held by token / vesting locks (mostly teams locking their own token).
// Contracts: https://github.com/DiamondzShadow/doggy-diamondz-lockz-contracts
// Each chain has a v1 factory (2026-12-11) and a v2 factory (2026-12-21); locks from both count.
const config = {
  arbitrum: {
    factories: [
      { factory: '0x492ECCaD3FA51d0B0725A25F0DD8d26535d61455', fromBlock: 532260920 },
      { factory: '0xF7d0899AAf0cD7546A7e99549a28eA9EF4f4f298', fromBlock: 535286043, key: 'v2' },
    ],
    v4: '0xd88F38F930b7952f2DB2432Cb002E7abbF3dD869',
    v3: ['0xC36442b4a4522E871399CD717aBDD847Ab11FE88'],
  },
  base: {
    factories: [
      { factory: '0xFbb438B8a4a71974F1177c9c07EAB1e9dFB2cC48', fromBlock: 68879702 },
      { factory: '0x04E00C26e0a42853F6e1e61e64289DB7a30E83F3', fromBlock: 73224641, key: 'v2' },
    ],
    v4: '0x7C5f5A4bBd8fD63184577525326123B519429bDc',
    v3: ['0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1'],
    slipstream: ['0x4857DB576eE0e45F10525eC59527BfD10beeC60b'],
  },
  robinhood: {
    factories: [
      { factory: '0x93422F7443213F5551EB09475F50a1138c565891', fromBlock: 135280953 },
      { factory: '0x44fC66478d3b2D8778E2FDd0CA55297EadCFBB25', fromBlock: 143148194, key: 'v2' },
    ],
    v4: '0x58daec3116aae6D93017bAAea7749052E8a04fA7',
  },
}

const tokenLockCreated = 'event TokenLockCreated(address indexed lock, address indexed token, address indexed beneficiary, uint256 amount, uint64 start, uint64 cliff, uint64 duration, uint256 tokenFee)'
const positionLockCreated = 'event PositionLockCreated(address indexed lock, address indexed positionManager, uint256 indexed tokenId, address owner, uint64 unlockTime)'

// lock-created events from every factory on this chain
async function lockLogs(api, eventAbi, extraKey) {
  const all = []
  for (const { factory, fromBlock, key } of config[api.chain].factories) {
    const logs = await getLogs2({ api, target: factory, fromBlock, eventAbi, extraKey: key ? `${extraKey}-${key}` : extraKey })
    all.push(...logs)
  }
  return all
}

async function positionTvl(api) {
  const { v4, v3 = [], slipstream = [] } = config[api.chain]
  const logs = await lockLogs(api, positionLockCreated, 'position-locks')
  if (!logs.length) return api.getBalances()

  // a position leaves its lock on withdrawal: count only positions the lock still holds
  const owners = await api.multiCall({
    abi: 'function ownerOf(uint256) view returns (address)',
    calls: logs.map(l => ({ target: l.positionManager, params: [l.tokenId] })),
    permitFailure: true,
  })
  const held = logs.filter((l, i) => owners[i]?.toLowerCase() === l.lock.toLowerCase())
  const is = (list, pm) => list.some(a => a.toLowerCase() === pm.toLowerCase())

  const v4Ids = held.filter(l => v4 && l.positionManager.toLowerCase() === v4.toLowerCase()).map(l => l.tokenId.toString())
  const v3Pairs = held.filter(l => is(v3, l.positionManager)).map(l => [l.positionManager, l.lock])
  const slipLocks = held.filter(l => is(slipstream, l.positionManager))

  if (v4Ids.length) await unwrapUniswapV4NFTs({ api, balances: api.getBalances(), nftAddress: v4, uniV4ExtraConfig: { positionIds: v4Ids } })
  if (v3Pairs.length) await sumTokens2({ api, uniV3nftsAndOwners: v3Pairs })
  for (const nftAddress of slipstream) {
    const positionIds = slipLocks.filter(l => l.positionManager.toLowerCase() === nftAddress.toLowerCase()).map(l => l.tokenId.toString())
    if (positionIds.length) await unwrapSlipstreamNFT({ api, balances: api.getBalances(), positionIds, nftAddress })
  }
  return api.getBalances()
}

async function vesting(api) {
  const logs = await lockLogs(api, tokenLockCreated, 'token-locks')
  return api.sumTokens({ tokensAndOwners: logs.map(l => [l.token, l.lock]) })
}

module.exports = {
  doublecounted: true,
  methodology: 'TVL counts Uniswap v3, Uniswap v4 and Aerodrome Slipstream liquidity positions held in Lockz position locks. Tokens held in Lockz token and vesting locks are reported under vesting.',
  start: '2026-12-11',
}

Object.keys(config).forEach(chain => {
  module.exports[chain] = { tvl: positionTvl, vesting }
})
