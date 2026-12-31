const { sumTokens2, nullAddress } = require('../helper/unwrapLPs')

// Uniswap V3 NonfungiblePositionManager on X Layer
const POSITION_MANAGER = '0x315e413a11ab0df498ef83873012430ca36638ae'

// Instant pool launches: the whole supply goes into a Uniswap V3 pool and the position stays in one of these lockers
const LOCKERS = [
  '0xa5c6b1a1b76d3db979381faede0cdbd4e089e47b', // August 2026, first
  '0x16ee293b3e789c97249952fc6fe7dfe7eb04aeb0', // August 2026, second
  '0xc58dd05e7d1558fe02c713428cd83593b2754453', // since 27 December 2026
]

const POSITION_META = 'function positionMeta(uint256) view returns (address creator, address meme, address pairToken, uint16 creatorShareBps)'
const TOKEN_OF_OWNER = 'function tokenOfOwnerByIndex(address, uint256) view returns (uint256)'

async function tvl(api) {
  const counts = await api.multiCall({ target: POSITION_MANAGER, abi: 'erc20:balanceOf', calls: LOCKERS })
  const owned = LOCKERS.flatMap((locker, i) => Array.from({ length: +counts[i] }, (_, index) => ({ locker, index })))
  if (!owned.length) return

  const ids = await api.multiCall({ target: POSITION_MANAGER, abi: TOKEN_OF_OWNER, calls: owned.map(({ locker, index }) => ({ params: [locker, index] })) })
  const metas = await api.multiCall({ abi: POSITION_META, calls: owned.map(({ locker }, i) => ({ target: locker, params: ids[i] })) })

  // Anyone can send a position NFT to a locker, only the ones it registered at a launch have a creator
  const launches = metas.map((meta, i) => ({ id: ids[i], pairToken: meta.pairToken, creator: meta.creator })).filter(({ creator }) => creator !== nullAddress)
  if (!launches.length) return

  // Only the pair token side: the launched token is not counted
  return sumTokens2({
    api,
    resolveUniV3: true,
    uniV3ExtraConfig: { nftAddress: POSITION_MANAGER, positionIds: launches.map(({ id }) => id) },
    uniV3WhitelistedTokens: [...new Set(launches.map(({ pairToken }) => pairToken.toLowerCase()))],
  })
}

module.exports = {
  doublecounted: true, // the locked Uniswap V3 positions are also part of Uniswap's TVL
  start: '2026-08-08',
  methodology: "The pair tokens (OKB, stablecoins and tokenized stocks) in the Uniswap V3 positions locked at launch. The launched tokens themselves are not counted.",
  xlayer: { tvl },
}
