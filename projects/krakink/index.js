const factory = '0x7e038e8ceedab75294f9c41a9f670f4cfcbda704'
const fromBlock = 64375624

async function tvl(api) {
  const toBlock = await api.getBlock()
  if (toBlock < fromBlock) return
  const launches = await api.getLogs({
    target: factory, fromBlock, toBlock, onlyArgs: true, cacheInCloud: true, maxBlockRange: 10000,
    eventAbi: 'event TokenLaunched(address indexed token,address indexed curve,address indexed deployer,address pairToken,uint256 launchConfigId,uint256 graduationThreshold)',
  })
  if (!launches.length) return
  const records = await api.multiCall({
    target: factory,
    abi: 'function getLaunchedToken(address) view returns ((address token,address curve,address deployer,address creatorFeeRecipient,address pairToken,uint256 graduationThreshold,uint24 poolFee,int24 tickSpacing,uint16 creatorTaxBps,bool buybackEnabled,uint8 phase,uint256 sweptQuote,uint256 sweptTokens,uint256 sweptAt,bool exists))',
    calls: launches.map(({ token }) => token),
  })
  const active = records.filter(record => Number(record.phase) === 0)
  const reserves = await api.multiCall({ abi: 'uint256:realQuoteReserve', calls: active.map(record => record.curve) })
  active.forEach((record, i) => api.add(record.pairToken, reserves[i]))
  for (const record of records)
    if (Number(record.phase) === 1) api.add(record.pairToken, record.sweptQuote)
}

module.exports = {
  start: '2026-12-21',
  methodology: 'Counts real quote reserves in Classic bonding curves and quote assets held by the factory pending graduation. Excludes virtual reserves, issued tokens, protocol fees, and Instant or graduated liquidity held in Uniswap v4.',
  ink: { tvl },
}
