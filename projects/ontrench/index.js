const { sumTokens2, nullAddress } = require('../helper/unwrapLPs')

const FACTORY = '0x72D30216Aca893e3D4F54B35bcBf0d24EB483089'

const FACTORY_ABI = {
  totalLaunches: 'function totalLaunches() external view returns (uint256)',
  allTokens: 'function allTokens(uint256) external view returns (address)',
  getLaunchedToken:
    'function getLaunchedToken(address token) external view returns (tuple(address token, address curve, address deployer, address creatorFeeRecipient, uint16 platformFeeBps, uint16 creatorTaxBps, uint256 graduationThreshold, uint256 launchedAt, bool graduated, bool exists))',
}

async function tvl(api) {
  const total = Number(await api.call({ abi: FACTORY_ABI.totalLaunches, target: FACTORY }))
  if (!total) return {}

  const indices = Array.from({ length: total }, (_, i) => i)
  const tokens = await api.multiCall({
    abi: FACTORY_ABI.allTokens,
    calls: indices.map((i) => ({ target: FACTORY, params: [i] })),
  })

  const infos = await api.multiCall({
    abi: FACTORY_ABI.getLaunchedToken,
    calls: tokens.map((t) => ({ target: FACTORY, params: [t] })),
  })

  const activeCurves = infos
    .filter((info) => info && info.exists && !info.graduated && info.curve)
    .map((info) => info.curve)

  if (!activeCurves.length) return {}

  return sumTokens2({
    api,
    owners: activeCurves,
    tokens: [nullAddress],
  })
}

module.exports = {
  methodology:
    'Sums native HYPE reserves held inside active ONTRENCH bonding curve contracts deployed by ElysiumTrenchFactory on Elysium L2 (Chain ID 99901).',
  elysium: {
    tvl,
  },
}
