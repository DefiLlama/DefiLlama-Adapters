const { setTimeout: sleep } = require('node:timers/promises')
const ADDRESSES = require('../helper/coreAssets.json')
const { getLogs2 } = require('../helper/cache/getLogs')
const { graphQuery } = require('../helper/http')

const NULL_ADDRESS = ADDRESSES.null

const methodology = 'Counts assets managed by Panoptic V2 collateral trackers plus idle underlying tokens in configured Panoptic PLP vaults. Ethereum and Robinhood discover pools from factory events. Arbitrum, Base, BNB Chain, Ink, and Unichain use the Panoptic subgraph for the pool list at the requested block, verify indexed pools against the factories, and read tracker addresses on-chain. Completeness on those chains depends on the subgraph pool list. Base also includes a registered legacy pool and uses factory events if subgraph discovery fails. CollateralTracker.totalAssets() includes deposits, assets deployed in AMM positions, and unrealized interest.'

const abi = {
  PoolDeployedV3: 'event PoolDeployed(address indexed poolAddress, address indexed uniswapPool, address collateralTracker0, address collateralTracker1, address riskEngine)',
  PoolDeployedV4: 'event PoolDeployed(address indexed poolAddress, bytes32 indexed idV4, address collateralTracker0, address collateralTracker1, address riskEngine)',
}

const poolFactories = (v3, v4) => [
  {
    target: v3,
    eventAbi: abi.PoolDeployedV3,
    extraKey: 'pool-deployed-v3',
  },
  {
    target: v4,
    eventAbi: abi.PoolDeployedV4,
    extraKey: 'pool-deployed-v4',
  },
]

const factories = poolFactories(
  '0x0000000000000aDC9A108591e718F2aee963a2a7',
  '0x0000000000000c51d0f8cf4bd9adE7191372a625',
)
const beaconFactories = poolFactories(
  '0x000000000000010Dd64d8fA43F47dCA1fC566C1d',
  '0x000000000000012CE154Fcf812A95F5111a6A636',
)

const subgraphBase = 'https://api.goldsky.com/api/public/project_cl9gc21q105380hxuh8ks53k3/subgraphs/panoptic-subgraph-'
const poolsQuery = `query Pools($block: Int!, $cursor: ID!) {
  _meta(block: { number: $block }) { block { number } hasIndexingErrors }
  panopticPools(
    first: 1000
    block: { number: $block }
    orderBy: id
    orderDirection: asc
    where: { panopticVersion_gte: "2", id_gt: $cursor }
  ) {
    id
    underlyingPool { isV4Pool }
  }
}`

const baseStartBlock = 70557576
const config = {
  ethereum: {
    start: '2026-06-09',
    startBlock: 25276309,
    factories,
    // PLP vaults, with the block each one was deployed at
    vaults: [
      { address: '0xd4e2c720a760049cc4151bcf61e3a9348db9cd92', fromBlock: 25296736 },
      { address: '0x236d0558f06cd60780b232d4ec4c92d2cb7e4d18', fromBlock: 25296782 },
      { address: '0x779a2aa634a004b3a3f3b322083744869bbc6d66', fromBlock: 24809033 },
      { address: '0x963fe9c93bc353602656ee4051a75114ba74d6c5', fromBlock: 24809057 },
    ],
  },
  robinhood: {
    start: '2026-09-14',
    startBlock: 62901925,
    factories,
    vaults: [
      { address: '0x08b24123252bd9c4dd473b6573d4cf67196ffc4b', fromBlock: 63972776 },
    ],
  },
  arbitrum: {
    start: '2026-12-15',
    startBlock: 533410086,
    subgraph: 'arbitrum/2.7.0',
  },
  base: {
    start: '2026-12-15',
    startBlock: baseStartBlock,
    subgraph: 'base/2.7.0',
    factories: beaconFactories,
    // The registered legacy Base pool predates the beacon-factory subgraph.
    legacyTrackers: [
      '0x0d82b189c96ebb1f44a7207e6a9cfb1e490f2869',
      '0x9ba1082ab3cb9edea988697a14bbe543a3dabed2',
    ],
    vaults: [
      { address: '0x41b7d0515d709a4fd2cf27f9d141d0c2f8713d04', fromBlock: baseStartBlock },
      { address: '0xb452af299c565d04b05e601eff2840e000c922f1', fromBlock: baseStartBlock },
    ],
  },
  bsc: {
    start: '2026-12-15',
    startBlock: 139406663,
    subgraph: 'bnb/2.7.0',
  },
  ink: {
    start: '2026-12-15',
    startBlock: 63803303,
    subgraph: 'ink/2.7.0',
  },
  unichain: {
    start: '2026-12-15',
    startBlock: 66550501,
    subgraph: 'unichain/2.7.0',
  },
}

async function subgraphPage(endpoint, block, cursor) {
  for (const delay of [1000, 2000, 4000]) {
    try {
      return await graphQuery(endpoint, poolsQuery, { block, cursor })
    } catch (error) {
      if (!/has only indexed up to block number|missing block: \d+, latest: \d+/.test(error.message))
        throw error
      await sleep(delay)
    }
  }
  return graphQuery(endpoint, poolsQuery, { block, cursor })
}

async function subgraphTrackers(subgraph, api, block) {
  const endpoint = `${subgraphBase}${subgraph}/gn`
  const pools = []
  let cursor = ''
  while (true) {
    const { _meta, panopticPools } = await subgraphPage(endpoint, block, cursor)
    if (_meta?.block?.number !== block || _meta.hasIndexingErrors)
      throw new Error(`Panoptic subgraph did not return a clean snapshot for ${subgraph} at block ${block}`)
    pools.push(...panopticPools)
    if (panopticPools.length < 1000) break
    cursor = panopticPools.at(-1).id
  }
  if (!pools.length) return []

  // Each factory mints its pool NFT using the PanopticPool address as the token ID.
  const owners = await api.multiCall({
    abi: 'function ownerOf(uint256) view returns (address)',
    calls: pools.map(({ id, underlyingPool }) => ({
      target: beaconFactories[underlyingPool.isV4Pool ? 1 : 0].target,
      params: [BigInt(id).toString()],
    })),
  })
  const unverified = pools.find((_, i) => !owners[i] || owners[i] === NULL_ADDRESS)
  if (unverified) throw new Error(`Panoptic factory membership could not be verified for ${unverified.id} at block ${block}`)

  const calls = pools.map(({ id }) => id)
  const trackers = await Promise.all([
    api.multiCall({ abi: 'address:collateralToken0', calls }),
    api.multiCall({ abi: 'address:collateralToken1', calls }),
  ])
  return trackers.flat()
}

async function factoryTrackers(api, block, startBlock, factories) {
  const trackers = []
  for (const { target, eventAbi, extraKey } of factories) {
    const logs = await getLogs2({
      api,
      target,
      fromBlock: startBlock,
      eventAbi,
      extraKey,
      skipCacheRead: true,
      onlyArgs: false,
      transform: (log) => ({
        blockNumber: log.blockNumber,
        collateralTracker0: log.args.collateralTracker0,
        collateralTracker1: log.args.collateralTracker1,
      }),
    })
    for (const { blockNumber, collateralTracker0, collateralTracker1 } of logs) {
      if (blockNumber <= block) trackers.push(collateralTracker0, collateralTracker1)
    }
  }
  return trackers
}

async function discoverTrackers(api, block, { startBlock, factories, subgraph }) {
  if (block < startBlock) return []
  if (!subgraph) return factoryTrackers(api, block, startBlock, factories)
  try {
    return await subgraphTrackers(subgraph, api, block)
  } catch (subgraphError) {
    if (!factories) throw subgraphError
    try {
      return await factoryTrackers(api, block, startBlock, factories)
    } catch (factoryError) {
      throw new AggregateError([subgraphError, factoryError], `Panoptic ${api.chain} TVL unavailable at block ${block}: subgraph and factory discovery failed`)
    }
  }
}

async function tvl(api) {
  const chainConfig = config[api.chain]
  const { startBlock, legacyTrackers = [], vaults = [] } = chainConfig
  const block = await api.getBlock()
  const trackers = await discoverTrackers(api, block, chainConfig)
  if (block >= startBlock) trackers.push(...legacyTrackers)
  const collateralTrackers = [...new Set(trackers.map((address) => address.toLowerCase()))]
  const tokens = await api.multiCall({
    abi: 'function asset() external view returns (address)',
    calls: collateralTrackers,
  })
  // V2 tracks AMM-deployed assets inside each CollateralTracker, unlike V1/V1.1
  // where the adapter reconstructs SFPM liquidity chunks separately.
  const balances = await api.multiCall({
    abi: 'function totalAssets() external view returns (uint256)',
    calls: collateralTrackers,
  })

  tokens.forEach((token, i) => {
    if (token.toLowerCase() === NULL_ADDRESS) return api.addGasToken(balances[i])
    api.add(token, balances[i])
  })

  // The vaults' collateral tracker shares are already in totalAssets() above; this adds what they have not deposited yet
  const liveVaults = vaults.filter((vault) => vault.fromBlock <= block).map((vault) => vault.address)
  if (!liveVaults.length) return
  const underlyings = await api.multiCall({ abi: 'address:underlyingToken', calls: liveVaults })
  await api.sumTokens({ tokensAndOwners: liveVaults.map((vault, i) => [underlyings[i], vault]) })
}

module.exports = Object.fromEntries(
  Object.entries(config).map(([chain, { start }]) => [chain, { tvl, methodology, start }]),
)
