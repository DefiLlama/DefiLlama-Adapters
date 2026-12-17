const ADDRESSES = require('../helper/coreAssets.json')
const { getLogs2 } = require('../helper/cache/getLogs')
const { blockQuery, graphQuery } = require('../helper/http')

const NULL_ADDRESS = ADDRESSES.null

const methodology = 'Counts assets managed by Panoptic V2 collateral trackers for all PanopticPool contracts deployed by the PanopticFactoryV3 and PanopticFactoryV4 contracts, plus the underlying tokens that Panoptic PLP vaults hold idle before depositing them into a collateral tracker. CollateralTracker.totalAssets() includes tracked deposits, assets deployed into AMM positions, and unrealized interest, so no separate SFPM chunk/subgraph accounting is needed.'

const abi = {
  PoolDeployedV3: 'event PoolDeployed(address indexed poolAddress, address indexed uniswapPool, address collateralTracker0, address collateralTracker1, address riskEngine)',
  PoolDeployedV4: 'event PoolDeployed(address indexed poolAddress, bytes32 indexed idV4, address collateralTracker0, address collateralTracker1, address riskEngine)',
}

const factories = [
  {
    target: '0x0000000000000aDC9A108591e718F2aee963a2a7',
    eventAbi: abi.PoolDeployedV3,
    extraKey: 'pool-deployed-v3',
  },
  {
    target: '0x0000000000000c51d0f8cf4bd9adE7191372a625',
    eventAbi: abi.PoolDeployedV4,
    extraKey: 'pool-deployed-v4',
  },
]

const subgraphBase = 'https://api.goldsky.com/api/public/project_cl9gc21q105380hxuh8ks53k3/subgraphs/panoptic-subgraph-'
const poolsQuery = `query Pools($block: Int!, $cursor: ID! = "") {
  _meta(block: { number: $block }) { block { number } hasIndexingErrors }
  panopticPools(
    first: 1000
    block: { number: $block }
    orderBy: id
    orderDirection: asc
    where: { panopticVersion_gte: "2", id_gt: $cursor }
  ) {
    id
    collateral0 { id }
    collateral1 { id }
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

async function subgraphTrackers(subgraph, api) {
  const endpoint = `${subgraphBase}${subgraph}/gn`
  let page = await blockQuery(endpoint, poolsQuery, { api })
  const block = page._meta?.block?.number
  const trackers = []
  while (true) {
    const { _meta, panopticPools } = page
    if (!block || !_meta || _meta.hasIndexingErrors)
      throw new Error(`Panoptic subgraph indexing error for ${subgraph}`)
    for (const { collateral0, collateral1 } of panopticPools) trackers.push(collateral0.id, collateral1.id)
    if (panopticPools.length < 1000) return { block, trackers }
    const cursor = panopticPools.at(-1).id
    page = await graphQuery(endpoint, poolsQuery, { block, cursor })
  }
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

async function tvl(api) {
  const { startBlock, factories, subgraph, legacyTrackers = [], vaults = [] } = config[api.chain]
  let block = await api.getBlock()
  let trackers = []
  if (block >= startBlock && subgraph) {
    const indexed = await subgraphTrackers(subgraph, api)
    block = indexed.block
    api.block = block
    trackers = block >= startBlock ? indexed.trackers.concat(legacyTrackers) : []
  } else if (block >= startBlock) {
    trackers = await factoryTrackers(api, block, startBlock, factories)
  }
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
