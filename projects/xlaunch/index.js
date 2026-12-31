const { getLogs2 } = require('../helper/cache/getLogs')
const { sumTokens2, nullAddress } = require('../helper/unwrapLPs')

// Uniswap V3 NonfungiblePositionManager on X Layer
const POSITION_MANAGER = '0x315e413a11ab0df498ef83873012430ca36638ae'

// Instant pool launches: the whole supply goes into a Uniswap V3 pool and the position stays in one of these lockers
const LOCKERS = [
  '0xa5c6b1a1b76d3db979381faede0cdbd4e089e47b', // August 2026, first
  '0x16ee293b3e789c97249952fc6fe7dfe7eb04aeb0', // August 2026, second
  '0xc58dd05e7d1558fe02c713428cd83593b2754453', // since 27 December 2026
]

// Dividend token launches: a bonding curve first, then a Uniswap V2 pair
const DIVIDEND_FACTORIES = [
  '0x7ad1301917e17e2a64b7a6c5b2d7d0f7f7c2f5a6', // August 2026
  '0xfbe0491af7fcfd346d3220fc6eb3d5ad11a59781', // since 27 December 2026
]
const FROM_BLOCK = 67377408 // first XLaunch contracts, 8 August 2026

const POSITION_META = 'function positionMeta(uint256) view returns (address creator, address meme, address pairToken, uint16 creatorShareBps)'
const TOKEN_OF_OWNER = 'function tokenOfOwnerByIndex(address, uint256) view returns (uint256)'
const TOKEN_LAUNCHED = 'event TokenLaunched(address indexed token, address indexed creator, address curve, address pairToken, address distributor, uint256 configId, uint256 initialBuy, uint256 boughtTokens)'

async function addLockedPools(api) {
  const counts = await api.multiCall({ target: POSITION_MANAGER, abi: 'erc20:balanceOf', calls: LOCKERS })
  const owned = LOCKERS.flatMap((locker, i) => Array.from({ length: +counts[i] }, (_, index) => ({ locker, index })))
  if (!owned.length) return

  const ids = await api.multiCall({ target: POSITION_MANAGER, abi: TOKEN_OF_OWNER, calls: owned.map(({ locker, index }) => ({ params: [locker, index] })) })
  const metas = await api.multiCall({ abi: POSITION_META, calls: owned.map(({ locker }, i) => ({ target: locker, params: ids[i] })) })

  // Anyone can send a position NFT to a locker, only the ones it registered at a launch have a creator
  const launches = metas.map((meta, i) => ({ id: ids[i], pairToken: meta.pairToken, creator: meta.creator })).filter(({ creator }) => creator !== nullAddress)
  if (!launches.length) return

  // Only the pair token side: the launched token is not counted
  await sumTokens2({
    api,
    resolveUniV3: true,
    uniV3ExtraConfig: { nftAddress: POSITION_MANAGER, positionIds: launches.map(({ id }) => id) },
    uniV3WhitelistedTokens: [...new Set(launches.map(({ pairToken }) => pairToken.toLowerCase()))],
  })
}

async function addCurves(api) {
  const launches = []
  for (const target of DIVIDEND_FACTORIES)
    launches.push(...await getLogs2({ api, target, fromBlock: FROM_BLOCK, eventAbi: TOKEN_LAUNCHED }))

  // A curve that sold out has moved everything it held into its Uniswap V2 pair, so its balance is zero
  return api.sumTokens({ tokensAndOwners: launches.map(({ pairToken, curve }) => [pairToken, curve]) })
}

async function tvl(api) {
  await addLockedPools(api)
  await addCurves(api)
}

module.exports = {
  doublecounted: true, // the locked Uniswap V3 positions are also part of Uniswap's TVL
  methodology: "The pair tokens (OKB, stablecoins and tokenized stocks) in the Uniswap V3 positions locked at launch, plus the pair tokens held by the bonding curves of dividend tokens. The launched tokens themselves are not counted, and neither is the liquidity of dividend tokens that left their curve for Uniswap V2.",
  xlayer: { tvl },
}
