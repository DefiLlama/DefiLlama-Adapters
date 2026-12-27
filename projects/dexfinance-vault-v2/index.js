const ADDRESSES = require('../helper/coreAssets.json');
const { abi } = require("../dexfinance-vault/abi");
const { sumTokens2, unwrapSlipstreamNFT, unwrapUniswapV3NFT, addUniV3LikePosition } = require('../helper/unwrapLPs');
const { getCache, setCache } = require('../helper/cache');

const CONFIG = {
  sonic: {
    factory: "0x095d35c49d2d0ea2eba3e2f9e377966db35af7e2",
    start: '2025-04-11', // 2025-04-12
  },
  avax: {
    factory: "0x5764dad2fd4b6918949c6ae86081819ca8c19749",
    start: '2025-08-12', // 2025-08-12
  },
  bsc: {
    factory: "0xc9dc65aed28bdb016726d32d0f8c2cd5c9461961",
    start: '2025-10-02', // 2025-10-03
  },
  ethereum: {
    factory: "0x4c1a8a04577286ce58d0723b1a90160f380e550a",
    start: '2026-01-28', // 2026-01-29
  },
  base: {
    factory: "0xcb34f261a5284554bb9fea8aa12a0578c4ba3fc6",
    start: '2025-04-11', // 2025-04-12
  },
  arbitrum: {
    factory: "0x061f8132b344cb2a32d3895eb3ebc2ff87455f79",
    start: '2026-02-16', // 2026-02-17
  },
  robinhood: {
    factory: '0x9DD987CBbF591D5bd7c2f5083d9D81be3359122B',
    start: '2026-07-07', // 2026-07-07
  },
  arc: {
    factory: '0x3ca7c79263101e7512ce5dd4bc7daf0f52cb24f5',
    start: '2026-09-21', // 2026-09-21
  },
};

const GDEX_TOKEN = "0x53Cb59D32a8d08fC6D3f81454f150946A028A44d";
const STAKING_CONTRACT = "0xd7D11E2d4E8E7b65E905aa9d16E488C37195Ca62";
const POOL_ADDRESS = "0x65B6ee9CaC744D4eed9886406EAD6bc4E5681068";

const algebraIntegralAbi = {
  positions: 'function positions(uint256) view returns (uint88 nonce, address operator, address token0, address token1, address deployer, int24 tickLower, int24 tickUpper, uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128, uint128 tokensOwed0, uint128 tokensOwed1)',
  poolByPair: 'function poolByPair(address, address) view returns (address)',
  customPoolByPair: 'function customPoolByPair(address, address, address) view returns (address)',
  globalState: 'function globalState() view returns (uint160 price, int24 tick, uint16 lastFee, uint8 pluginConfig, uint16 communityFee, bool unlocked)',
};

const CACHE_PROJECT = 'dexfinance-vault-v2';

// Farm connectors of every vault: [{ vault, connector }].
// The vaults are beacon proxies and DexFi at times points the beacon at an implementation without the farm getters
// (ethereum 2026-12-20 ~20:00 to 2026-12-21 ~01:30 UTC: farmsCount reverted on all 28 vaults, on every chain at once).
// The connectors are separate contracts and keep answering, so the connector list of the last successful read of a
// vault is stored and used for a vault whose farms cannot be read. Balances are always read live.
const getVaultConnectors = async (api, factory) => {
  const vaults = (await api.fetchList({ lengthAbi: abi.factory.vaultsLength, itemAbi: abi.factory.vaults, target: factory, permitFailure: true })).filter(Boolean);
  const farmCounts = await api.multiCall({ abi: abi.vault.farmsLength, calls: vaults, permitFailure: true });

  const farmCalls = [];
  vaults.forEach((vault, i) => {
    for (let j = 0; j < +(farmCounts[i] ?? 0); j++) farmCalls.push({ target: vault, params: j });
  });
  const farms = await api.multiCall({ abi: abi.vault.farms, calls: farmCalls, permitFailure: true });
  const connectorCalls = farmCalls.map(({ target }, i) => farms[i] ? { target, params: farms[i].beacon } : null);
  const connectors = await api.multiCall({ abi: abi.vault.farmConnector, calls: connectorCalls.filter(Boolean), permitFailure: true });

  // a vault is read completely when its farm count and each of its farms and connectors answered
  const live = {};
  const incomplete = new Set();
  vaults.forEach((vault, i) => {
    if (farmCounts[i] == null) incomplete.add(vault);
    else live[vault] = [];
  });
  let k = 0;
  connectorCalls.forEach((call, i) => {
    const vault = farmCalls[i].target;
    const connector = call ? connectors[k++] : null;
    if (connector) live[vault].push(connector);
    else incomplete.add(vault);
  });

  const now = Math.floor(Date.now() / 1000);
  // the stored list describes the present, a run at a past timestamp neither reads nor writes it
  const isCurrentRun = !api.timestamp || api.timestamp > now - 6 * 3600;
  const cache = isCurrentRun ? await getCache(CACHE_PROJECT, api.chain) : {};
  const stored = cache.connectors ?? {};

  if (vaults.length && incomplete.size === vaults.length && !vaults.some(vault => stored[vault]))
    throw new Error(`dexfinance-vault-v2: farms of all ${vaults.length} vaults on ${api.chain} are unreadable and no stored connector list exists`);

  const vaultConnectors = [];
  let changed = false;
  vaults.forEach(vault => {
    let list = live[vault] ?? [];
    if (incomplete.has(vault)) {
      // keep what did answer, add what the last complete read knew
      list = [...new Set([...list, ...(stored[vault] ?? [])])];
    } else if (isCurrentRun && JSON.stringify(stored[vault]) !== JSON.stringify(list)) {
      stored[vault] = list;
      changed = true;
    }
    list.forEach(connector => vaultConnectors.push({ vault, connector }));
  });
  if (incomplete.size) api.log(`dexfinance-vault-v2 ${api.chain}: farms unreadable on ${incomplete.size} of ${vaults.length} vaults, used stored connector lists`);
  if (changed) await setCache(CACHE_PROJECT, api.chain, { connectors: stored });

  return vaultConnectors;
};

const getChainFarms = async (api) => {
  const { factory } = CONFIG[api.chain];
  const vaultFarmsWithConnectors = await getVaultConnectors(api, factory);

  const calls = vaultFarmsWithConnectors.map(({ connector }) => connector);
  const [stakingTokens, tokenIds] = await Promise.all([
    api.multiCall({ calls, abi: abi.farm.stakingToken, permitFailure: true }),
    api.multiCall({ calls, abi: abi.farm.tokenId, permitFailure: true }),
  ]);

  const nftFarms = [];
  const tokenFarms = [];
  vaultFarmsWithConnectors.forEach((item, i) => {
    if (!stakingTokens[i]) return;
    if (tokenIds[i] && +tokenIds[i] > 0) {
      nftFarms.push({ ...item, stakingToken: stakingTokens[i], tokenId: tokenIds[i] });
    } else {
      tokenFarms.push({ ...item, stakingToken: stakingTokens[i] });
    }
  });

  return { nftFarms, tokenFarms };
};

const unwrapAlgebraIntegralNFT = async (api, nftAddress, factory, positionIds) => {
  // a position, pool or pool state that cannot be read skips only that position
  const positions = (await api.multiCall({ abi: algebraIntegralAbi.positions, target: nftAddress, calls: positionIds, permitFailure: true })).filter(Boolean);
  const [defaultPools, customPools] = await Promise.all([
    api.multiCall({ abi: algebraIntegralAbi.poolByPair, target: factory, calls: positions.map(p => ({ params: [p.token0, p.token1] })), permitFailure: true }),
    api.multiCall({ abi: algebraIntegralAbi.customPoolByPair, target: factory, calls: positions.map(p => ({ params: [p.deployer, p.token0, p.token1] })), permitFailure: true }),
  ]);
  const pools = positions.map((p, i) => {
    const pool = p.deployer === ADDRESSES.null ? defaultPools[i] : customPools[i];
    return pool && pool !== ADDRESSES.null ? pool.toLowerCase() : null;
  });
  const uniquePools = [...new Set(pools.filter(Boolean))];
  const states = await api.multiCall({ abi: algebraIntegralAbi.globalState, calls: uniquePools, permitFailure: true });
  const ticks = Object.fromEntries(uniquePools.map((pool, i) => [pool, states[i]?.tick]));
  positions.forEach(({ token0, token1, liquidity, tickLower, tickUpper }, i) => {
    const tick = ticks[pools[i]];
    if (tick === undefined || tick === null) return;
    addUniV3LikePosition({ api, token0, token1, liquidity: +liquidity, tickLower: +tickLower, tickUpper: +tickUpper, tick: +tick });
  });
};

const tvl = async (api) => {
  if (api.timestamp && api.timestamp < CONFIG[api.chain].start) return {};

  const { nftFarms, tokenFarms } = await getChainFarms(api);

  // NFT positions
  const nftPositionMapping = {};
  nftFarms.forEach(({ stakingToken, tokenId }) => {
    const nft = stakingToken.toLowerCase();
    if (!nftPositionMapping[nft]) nftPositionMapping[nft] = [];
    nftPositionMapping[nft].push(tokenId);
  });
  const nftAddresses = Object.keys(nftPositionMapping);
  const [factoryResults, deployerResults, poolManagerResults] = await Promise.all([
    api.multiCall({ calls: nftAddresses, abi: 'address:factory', permitFailure: true }),
    api.multiCall({ calls: nftAddresses, abi: 'address:deployer', permitFailure: true }),
    api.multiCall({ calls: nftAddresses, abi: 'address:poolManager', permitFailure: true }),
  ]);

  // detect Shadow: deployer exists AND deployer has RamsesV3Factory
  const deployersToCheck = deployerResults.map((d, i) => d ? { target: d, idx: i } : null).filter(Boolean);
  const ramsesFactoryResults = deployersToCheck.length
    ? await api.multiCall({ calls: deployersToCheck.map(d => d.target), abi: 'address:RamsesV3Factory', permitFailure: true })
    : [];
  const shadowSet = new Set();
  deployersToCheck.forEach((d, j) => { if (ramsesFactoryResults[j]) shadowSet.add(d.idx); });

  // detect Slipstream and Algebra from factory
  const factoriesWithIndex = factoryResults.map((f, i) => f ? { target: f, idx: i } : null).filter(Boolean);
  const [poolImplResults, poolByPairResults, customPoolByPairResults] = factoriesWithIndex.length ? await Promise.all([
    api.multiCall({ calls: factoriesWithIndex.map(f => f.target), abi: 'address:poolImplementation', permitFailure: true }),
    api.multiCall({ calls: factoriesWithIndex.map(f => ({ target: f.target, params: [ADDRESSES.null, ADDRESSES.null] })), abi: algebraIntegralAbi.poolByPair, permitFailure: true }),
    api.multiCall({ calls: factoriesWithIndex.map(f => ({ target: f.target, params: [ADDRESSES.null, ADDRESSES.null, ADDRESSES.null] })), abi: algebraIntegralAbi.customPoolByPair, permitFailure: true }),
  ]) : [[], [], []];
  const slipstreamSet = new Set();
  const algebraIntegralSet = new Set();
  const algebraSet = new Set();
  factoriesWithIndex.forEach((f, j) => {
    if (poolImplResults[j]) slipstreamSet.add(f.idx);
    // Algebra Integral >= 1.2: positions() carries a deployer field
    else if (customPoolByPairResults[j] !== null && customPoolByPairResults[j] !== undefined) algebraIntegralSet.add(f.idx);
    else if (poolByPairResults[j] !== null && poolByPairResults[j] !== undefined) algebraSet.add(f.idx);
  });

  for (let i = 0; i < nftAddresses.length; i++) {
    const positionIds = nftPositionMapping[nftAddresses[i]];
    if (shadowSet.has(i)) {
      await unwrapSlipstreamNFT({ api, nftAddress: nftAddresses[i], positionIds, isShadow: true });
    } else if (slipstreamSet.has(i)) {
      await unwrapSlipstreamNFT({ api, nftAddress: nftAddresses[i], positionIds });
    } else if (algebraIntegralSet.has(i)) {
      await unwrapAlgebraIntegralNFT(api, nftAddresses[i], factoryResults[i], positionIds);
    } else if (algebraSet.has(i)) {
      await unwrapUniswapV3NFT({ api, nftAddress: nftAddresses[i], uniV3ExtraConfig: { positionIds }, isAlgebra: true });
    } else if (poolManagerResults[i]) {
      await sumTokens2({ api, uniV4ExtraConfig: { nftAddress: nftAddresses[i], positionIds } });
    } else if (factoryResults[i]) {
      await sumTokens2({ api, uniV3ExtraConfig: { nftAddress: nftAddresses[i], positionIds } });
    }
  }

  // ERC20 tokens and LPs
  const liquidityCalls = tokenFarms.map(({ connector }) => ({ target: connector, params: [connector] }));
  const liquidities = await api.multiCall({ calls: liquidityCalls, abi: abi.vault.liquidity, permitFailure: true });
  tokenFarms.forEach(({ stakingToken }, i) => {
    if (liquidities[i]) api.add(stakingToken, liquidities[i]);
  });
  await sumTokens2({ api, resolveLP: true });
};

module.exports = {
  hallmarks: [
    ['2025-04-12', "Launch on Base"],
    ['2025-05-03', "Launch on Sonic"],
    ['2025-08-12', "Launch on Avalanche"],
    ['2025-10-03', "Launch on BNB Chain"],
    ['2026-01-29', "Launch on Ethereum"],
    ['2026-02-17', "Launch on Arbitrum"],
    ['2026-07-07', "Launch on Robinhood"],
    ['2026-09-21', "Launch on Arc"],
  ],
  sonic:    { tvl },
  avax:     { tvl },
  bsc:      { tvl },
  ethereum: { tvl },
  base:     {
    tvl: async (api) => {
      await tvl(api)
      await sumTokens2({ api, tokens: [ADDRESSES.base.WETH], owners: [POOL_ADDRESS] })
      api.removeTokenBalance(GDEX_TOKEN)
    },
    staking: async (api) => {
      if (api.timestamp && api.timestamp < CONFIG[api.chain].start) return {};

      await sumTokens2({ api, tokens: [GDEX_TOKEN], owners: [STAKING_CONTRACT, POOL_ADDRESS] })

      // gDEX held directly by vault farm connectors
      const { tokenFarms } = await getChainFarms(api);
      const liquidityCalls = tokenFarms.map(({ connector }) => ({ target: connector, params: [connector] }));
      const liquidities = await api.multiCall({ calls: liquidityCalls, abi: abi.vault.liquidity, permitFailure: true });
      tokenFarms.forEach(({ stakingToken }, i) => {
        if (liquidities[i] && stakingToken.toLowerCase() === GDEX_TOKEN.toLowerCase())
          api.add(GDEX_TOKEN, liquidities[i]);
      });
    },
  },
  arbitrum: { tvl },
  robinhood: { tvl },
  arc: { tvl },
};
