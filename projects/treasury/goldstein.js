const { sumTokens2 } = require('../helper/unwrapLPs')

// Goldstein Group treasury: the protocol-owned GLD/GLDSTN Uniswap v4 positions, held by the LP custodian.
// The V4 PositionManager has no tokenOfOwnerByIndex, so the custodian's own arrivals list names the positions;
// only those it still owns are counted.
const LP_CUSTODIAN = '0xdfA6d045DBB3F538A7Dcca549e262Ae549514744'
const GLDSTN = '0xfCE34D21A92069100E3226638140706cF03a266E'
const V4_POSITION_MANAGER = '0x58daec3116aae6D93017bAAea7749052E8a04fA7'

async function getPositionIds(api) {
  const ids = (await api.fetchList({ lengthAbi: 'arrivalsCount', itemAbi: 'function arrivals(uint256) view returns (uint256)', target: LP_CUSTODIAN }))
    .map(id => id.toString())
  if (!ids.length) return []
  // burned positions revert on ownerOf
  const owners = await api.multiCall({ abi: 'function ownerOf(uint256) view returns (address)', target: V4_POSITION_MANAGER, calls: ids, permitFailure: true })
  return ids.filter((_, i) => owners[i] && owners[i].toLowerCase() === LP_CUSTODIAN.toLowerCase())
}

// the non-GLDSTN side of the positions (GLD)
async function tvl(api) {
  const positionIds = await getPositionIds(api)
  if (positionIds.length)
    await sumTokens2({ api, resolveUniV4: true, uniV4ExtraConfig: { positionIds, nftAddress: V4_POSITION_MANAGER, blacklistedTokens: [GLDSTN] } })
  return api.getBalances()
}

// the GLDSTN side of the positions
async function ownTokens(api) {
  const positionIds = await getPositionIds(api)
  if (positionIds.length)
    await sumTokens2({ api, resolveUniV4: true, uniV4ExtraConfig: { positionIds, nftAddress: V4_POSITION_MANAGER, whitelistedTokens: [GLDSTN] } })
  return api.getBalances()
}

module.exports = {
  robinhood: { tvl, ownTokens },
}
