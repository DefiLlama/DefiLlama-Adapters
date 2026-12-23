const sdk = require('@defillama/sdk')
const { sumTokens2 } = require('../helper/unwrapLPs')
const { getLogs2 } = require('../helper/cache/getLogs')
const { getCache, setCache } = require('../helper/cache')
const ADDRESSES = require('../helper/coreAssets.json')

const PROJECT = 'delta-liquidity'
const MANAGED_OPEN_V4_ABI = 'event ManagedOpenV4(address indexed owner, bytes32 indexed poolId, uint256[] tokenIds)'
const RESCAN_BLOCKS = 2000

const CONFIG = {
  robinhood: {
    managers: [
      { address: '0x64680254BF644BBdDe394b95129895c13317FeD4', fromBlock: 29958861 }, // ladder v1
      { address: '0xC5941433114BB47a9733CB31a0A3A3dBfF45B418', fromBlock: 37292861 }, // v2
      { address: '0x5cA6214227D1195c4b7b4B96847b8966c688295D', fromBlock: 43637319 }, // v3
      { address: '0xAC6a35D097bB230EB9966dDd8E5970055a622D98', fromBlock: 47955644 }, // v4
      { address: '0x077AF3f17C0ef7Bb04A9882e1955e9C23D2F9e91', fromBlock: 49481958 }, // v5
      { address: '0xf321ED71750C3E627a0f435C8950429f231E3497', fromBlock: 51528669 }, // v6
      { address: '0x56Bf0F5B26d888b989a9A20eC2164F0CA560836c', fromBlock: 52778747 }, // v7
      { address: '0xbCb96b15dC2246D242c879316c86e25e846ad5FB', fromBlock: 57152395 }, // v8
      { address: '0x83551A233f6D7b3cb4dEFBF55AbFD887C6811ce4', fromBlock: 62065759 }, // v9
      { address: '0x24F4A03352e9fACd1005Aa35A7822c83A140F7f7', fromBlock: 70055277 }, // range orders
    ],
    vaultFactory: '0x68EDc4948F60D21c4a7Dcbb8Ed4500cE6D0b153c',
    farmFactoryV2: '0xc6F0E707574Fce5Da8B125edD9529DbAF985e62A',
    routers: [
      '0x46dFEa430d1F069C129E26445319562e29f39C47', // v3
      '0x75A361513Ccad1b1E9AAe33458764Df06001DC43', // v2
    ],
    npm: '0x73991a25C818Bf1f1128dEAaB1492D45638DE0D3',
    posm: '0x58daec3116aae6D93017bAAea7749052E8a04fA7',
    stateView: '0xF3334192D15450CdD385c8B70e03f9A6bD9E673b',
    tokens: [
      ADDRESSES.null,
      ADDRESSES.robinhood.WETH,
      ADDRESSES.robinhood.USDG,
      ADDRESSES.robinhood.USDe,
    ],
    delta: '0xe8ffd7e24187F72afB08d75B1bb13088A989a791',
  },

  bsc: {
    managers: [
      { address: '0x17425c9E2e4F2Ef88736E9Df578C169153444dA4', fromBlock: 128104795 }, // ladder V3 half
      { address: '0xc774edbEaf3e190b8fE9B9EBC753b58408949430', fromBlock: 128104800 }, // ladder V4 half
      { address: '0xfBDd2b71843eB8c72A819FeDc2462f5CeE48A9b8', fromBlock: 128619259 }, // range orders V3
      { address: '0x323dCfd09C2A7Cf071b580f57Ed0EEdB655248c6', fromBlock: 128619264 }, // range orders V4
    ],
    npm: '0x7b8A01B39D58278b5DE7e48c8449c9f4F5170613',
    posm: '0x7A4a5c919aE2541AeD11041A1AEeE68f1287f95b',
    stateView: '0xd13Dd3D6E93f276FAfc9Db9E6BB47C1180aeE0c4',
    tokens: [
      ADDRESSES.null,
      '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c', // WBNB
      '0x55d398326f99059fF775485246999027B3197955', // USDT
      '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', // USDC
    ],
  },

  base: {
    managers: [
      { address: '0x17425c9E2e4F2Ef88736E9Df578C169153444dA4', fromBlock: 53125657 }, // ladder V3 half
      { address: '0x40415bDB5FBe2EB13b60217920cB4B173C910199', fromBlock: 53518815 }, // ladder V4 half
      { address: '0xc774edbEaf3e190b8fE9B9EBC753b58408949430', fromBlock: 53125657 }, // earlier ladder V4 half
      { address: '0xfBDd2b71843eB8c72A819FeDc2462f5CeE48A9b8', fromBlock: 53125658 }, // range orders V3
      { address: '0x323dCfd09C2A7Cf071b580f57Ed0EEdB655248c6', fromBlock: 53125658 }, // range orders V4
    ],
    npm: '0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1',
    posm: '0x7C5f5A4bBd8fD63184577525326123B519429bDc',
    stateView: '0xA3c0c9b65baD0b08107Aa264b0f3dB444b867A71',
    tokens: [
      ADDRESSES.null,
      '0x4200000000000000000000000000000000000006', // WETH
      '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', // USDC
    ],
  },

  arc: {
    managers: [
      { address: '0xc6f0e707574fce5da8b125edd9529dbaf985e62a', fromBlock: 21172708 }, // ladder V9
    ],
    npm: '0x39654a85a4c05127f5fd6ed22caec077a0fb1377',
    posm: '0x6049c9a0e26405c0985f9e3685c87d0ae917f82b',
    stateView: '0xf3334192d15450cdd385c8b70e03f9a6bd9e673b',
    // Native gas balance IS this USDC: do not add ADDRESSES.null or it is counted twice
    tokens: ['0x3600000000000000000000000000000000000000'],
  },

  elysium: {
    managers: [
      { address: '0xbCd49002eF5167086459a3046c37ffEC830283dE', fromBlock: 2605915 }, // ladder V3 half
      { address: '0xb82F12DBc567596Ac144C1AE5B5cAbd8559840da', fromBlock: 2605922 }, // ladder V4 half
      { address: '0xaa0912aF86E7a87F39F0C1Fc73DE9F9d484AE1b8', fromBlock: 2605928 }, // range orders V3
      { address: '0xE1524E28F4381dDCd547b89427b84eC9A720aA19', fromBlock: 2605995 }, // range orders V4
    ],
    npm: '0xF025e0Fe9E331A0eF05c2ad3C4E9C64b625cda6f',
    posm: '0x1d1C51b9d07fD27d36412A2b66CC23D19Eb3E518',
    stateView: '0x27ed73ae0652fdcf71d6793412a7525f32be9dfe',
    tokens: [
      ADDRESSES.null,
      ADDRESSES.elysium.WHYPE,
      ADDRESSES.elysium.USDC,
    ],
  },
}

// TVL and staking share the same discovery results per chain and block
const discoveryCache = {}

async function getOwnersAndTokens(api) {
  const block = await api.getBlock()
  const key = `${api.chain}-${block}`
  if (!discoveryCache[key]) discoveryCache[key] = _getOwnersAndTokens(api)
  return discoveryCache[key]
}

async function _getOwnersAndTokens(api) {
  const { managers, vaultFactory, farmFactoryV2, routers = [] } = CONFIG[api.chain]

  // Delta vaults (each vault custodies one Uniswap V3 position NFT)
  const vaults = vaultFactory ? await api.fetchList({
    lengthAbi: 'uint256:vaultCount',
    itemAbi: 'function allVaults(uint256) view returns (address)',
    target: vaultFactory,
  }) : []

  // Legacy V2 farms custody Uniswap V2 LP tokens
  const farmsV2 = farmFactoryV2 ? await api.fetchList({
    lengthAbi: 'uint256:farmCount',
    itemAbi: 'function allFarms(uint256) view returns (address)',
    target: farmFactoryV2,
  }) : []

  const lpTokens = farmsV2.length
    ? await api.multiCall({ abi: 'address:stakingToken', calls: farmsV2 })
    : []

  const owners = [...managers.map(i => i.address), ...routers, ...vaults, ...farmsV2]
  const positionIds = await getV4PositionIds(api)

  return { owners, lpTokens, positionIds }
}

// Uniswap V4 positions held by managers, enumerated from their open events
// and filtered to those still custodied.
async function getV4PositionIds(api) {
  const { managers, posm } = CONFIG[api.chain]
  const addresses = managers.map(i => i.address)
  const block = await api.getBlock()
  const isCurrentRun = !api.timestamp || Date.now() / 1e3 - api.timestamp < 3600
  const cache = isCurrentRun ? await getCache(PROJECT, api.chain) : {}
  const toIds = logs => logs.flatMap(i => i.tokenIds.map(j => j.toString()))

  let candidateIds = []

  if (cache.lastBlock && cache.lastBlock <= block) {
    const opened = await sdk.getEventLogs({
      chain: api.chain,
      targets: addresses,
      eventAbi: MANAGED_OPEN_V4_ABI,
      fromBlock: cache.lastBlock - RESCAN_BLOCKS,
      toBlock: block,
      onlyArgs: true,
      flatten: true,
      skipCache: true,
    })
    candidateIds = [...cache.liveIds, ...toIds(opened)]
  } else {
    for (const { address: target, fromBlock } of managers) {
      if (!fromBlock) throw new Error(`Missing fromBlock for ${target} on ${api.chain}`)

      const opened = await getLogs2({
        api,
        target,
        eventAbi: MANAGED_OPEN_V4_ABI,
        fromBlock,
        extraKey: 'managed-open-v4',
        useIndexer: true,
      })

      candidateIds.push(...toIds(opened))
    }
  }

  candidateIds = [...new Set(candidateIds)]

  const positionOwners = await api.multiCall({
    abi: 'function ownerOf(uint256) view returns (address)',
    calls: candidateIds.map(i => ({ target: posm, params: [i] })),
    permitFailure: true,
  })

  if (isCurrentRun) {
    await setCache(PROJECT, api.chain, {
      lastBlock: block,
      liveIds: candidateIds.filter((_, i) => positionOwners[i]),
    })
  }

  const managerSet = new Set(addresses.map(i => i.toLowerCase()))

  return candidateIds.filter((_, i) =>
    positionOwners[i] &&
    managerSet.has(positionOwners[i].toLowerCase())
  )
}

async function tvl(api) {
  const { tokens, npm, posm, stateView, delta } = CONFIG[api.chain]
  const { owners, lpTokens, positionIds } = await getOwnersAndTokens(api)
  const blacklistedTokens = delta ? [delta] : []

  // Uniswap V3 positions + ERC20/native balances + legacy LP
  await sumTokens2({
    api,
    owners,
    tokens: [...tokens, ...lpTokens],
    resolveUniV3: true,
    resolveLP: true,
    blacklistedTokens,
    uniV3ExtraConfig: { nftAddress: npm },
  })

  // Uniswap V4 positions
  if (positionIds.length) {
    await sumTokens2({
      api,
      blacklistedTokens,
      resolveUniV4: true,
      uniV4ExtraConfig: {
        nftAddress: posm,
        stateViewer: stateView,
        positionIds,
      },
    })
  }
}

async function staking(api) {
  const { npm, posm, stateView, delta } = CONFIG[api.chain]
  const { owners, positionIds } = await getOwnersAndTokens(api)

  // Direct DELTA balances + DELTA side of V3 positions
  await sumTokens2({
    api,
    owners,
    tokens: [delta],
    resolveUniV3: true,
    uniV3WhitelistedTokens: [delta],
    uniV3ExtraConfig: { nftAddress: npm },
  })

  // DELTA side of V4 positions
  if (positionIds.length) {
    await sumTokens2({
      api,
      resolveUniV4: true,
      uniV3WhitelistedTokens: [delta],
      uniV4ExtraConfig: {
        nftAddress: posm,
        stateViewer: stateView,
        positionIds,
      },
    })
  }
}

module.exports = {
  methodology:
    'TVL counts assets custodied by Delta contracts on Robinhood Chain, BNB Chain, Base, Arc and Elysium: Uniswap V3 and V4 position NFTs held by the ladder and range order managers (unwrapped to underlying token amounts; V4 positions enumerated from the managers\' open events and filtered to those still custodied) and token balances held by those contracts. On Robinhood Chain it also counts Delta vaults, liquidity router balances and Uniswap V2 LP tokens staked in legacy farms. Vault share tokens and farm receipt tokens are excluded to avoid double counting. User-custodied positions are not counted.',
  doublecounted: true,
}

Object.keys(CONFIG).forEach(chain => {
  module.exports[chain] = CONFIG[chain].delta ? { tvl, staking } : { tvl }
})

module.exports.isHeavyProtocol = true
