const ADDRESSES = require('../helper/coreAssets.json')
const { getLogs2 } = require('../helper/cache/getLogs')

const NULL_ADDRESS = ADDRESSES.null

const methodology = 'Counts assets managed by Panoptic V2 collateral trackers for all PanopticPool contracts deployed by the PanopticFactoryV3 and PanopticFactoryV4 contracts (plus the registered legacy pool on Base), and the underlying tokens that configured Panoptic PLP vaults hold idle before depositing them into a collateral tracker. CollateralTracker.totalAssets() includes tracked deposits, assets deployed into AMM positions, and unrealized interest.'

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

const originalFactories = poolFactories(
  '0x0000000000000aDC9A108591e718F2aee963a2a7',
  '0x0000000000000c51d0f8cf4bd9adE7191372a625',
)
const beaconFactories = poolFactories(
  '0x000000000000010Dd64d8fA43F47dCA1fC566C1d',
  '0x000000000000012CE154Fcf812A95F5111a6A636',
)
const bothGenerations = (beaconStartBlock) => [
  ...originalFactories,
  ...beaconFactories.map(factory => ({ ...factory, fromBlock: beaconStartBlock })),
]

const baseStartBlock = 70557576
const config = {
  ethereum: {
    start: '2026-06-09',
    startBlock: 25276309,
    factories: bothGenerations(26636684),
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
    factories: bothGenerations(138783594),
    vaults: [
      { address: '0x08b24123252bd9c4dd473b6573d4cf67196ffc4b', fromBlock: 63972776 },
    ],
  },
  arbitrum: {
    start: '2026-12-15',
    startBlock: 533410086,
    factories: beaconFactories,
  },
  base: {
    start: '2026-12-15',
    startBlock: baseStartBlock,
    factories: beaconFactories,
    // The registered legacy Base pool predates the beacon factories.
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
    factories: beaconFactories,
  },
  ink: {
    start: '2026-12-15',
    startBlock: 63803303,
    factories: beaconFactories,
  },
  unichain: {
    start: '2026-12-15',
    startBlock: 66550501,
    factories: beaconFactories,
  },
}

async function tvl(api) {
  const { startBlock, factories, legacyTrackers = [], vaults = [] } = config[api.chain]
  const block = await api.getBlock()

  const trackers = []
  if (block >= startBlock) {
    for (const { target, eventAbi, extraKey, fromBlock = startBlock } of factories) {
      if (block < fromBlock) continue
      const logs = await getLogs2({
        api,
        target,
        fromBlock,
        eventAbi,
        extraKey,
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
    trackers.push(...legacyTrackers)
  }

  const collateralTrackers = [...new Set(trackers.map((address) => address.toLowerCase()))]
  if (collateralTrackers.length) {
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
  }

  // The vaults' collateral tracker shares are already in totalAssets() above; this adds what they have not deposited yet
  const liveVaults = vaults.filter((vault) => vault.fromBlock <= block).map((vault) => vault.address)
  if (!liveVaults.length) return
  const underlyings = await api.multiCall({ abi: 'address:underlyingToken', calls: liveVaults })
  await api.sumTokens({ tokensAndOwners: liveVaults.map((vault, i) => [underlyings[i], vault]) })
}

module.exports = Object.fromEntries(
  Object.entries(config).map(([chain, { start }]) => [chain, { tvl, methodology, start }]),
)
