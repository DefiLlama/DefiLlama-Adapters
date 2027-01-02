const { getLogs } = require('./cache/getLogs')
const ADDRESSES = require('./coreAssets.json')
const sdk = require('@defillama/sdk');
const { default: BigNumber } = require('bignumber.js');
const abi = require('./abis/aave.json');
const { getChainTransform, getFixBalances, } = require('../helper/portedTokens')
const { sumTokens2, } = require('../helper/unwrapLPs');
const methodologies = require('./methodologies');

async function getV2Reserves(api, addressesProviderRegistry, dataHelperAddress, { abis = {}, v3 } = {}) {
  let validProtocolDataHelpers

  const _abi = {
    getAddressesProvidersList: abi.getAddressesProvidersList,
    getAddress: abi.getAddress,
    getReservesList: abi.getReservesList,
    getReserveData: v3 ? abi.getReserveDataV3 : abi.getReserveData,
  }

  if (abis)
    for (const k in abis) _abi[k] = abis[k]

  if (dataHelperAddress === undefined) {
    const addressesProviders = await api.call({ target: addressesProviderRegistry, abi: _abi.getAddressesProvidersList, })


    const protocolDataHelpers = await api.multiCall({
      calls: addressesProviders.map((provider) => ({
        target: provider,
        params: "0x0100000000000000000000000000000000000000000000000000000000000000",
      })),
      abi: _abi.getAddress,
    })


    validProtocolDataHelpers = protocolDataHelpers.filter((helper) => helper !== ADDRESSES.null)

    if (!validProtocolDataHelpers.length) {
      console.log('No valid protocol data helpers found for', api.chain, addressesProviders)
      const lendingPools = await api.multiCall({ calls: addressesProviders, abi: 'address:getLendingPool', })
      const aTokenAddresses = []
      const reserveAddresses = []
      const borrowedAmounts = []

      const poolResults = await Promise.all(lendingPools.map(async (lendingPool) => {
        const reserves = await api.call({ target: lendingPool, abi: _abi.getReservesList, })
        const reserveData = reserves.length ? await api.multiCall({ calls: reserves, abi: _abi.getReserveData, target: lendingPool, }) : []
        const poolBorrowed = new Array(reserveData.length)

        if (v3) {
          if (reserveData.length) {
            const [supplyVariable, supplyStable] = await Promise.all([
              api.multiCall({ abi: 'erc20:totalSupply', calls: reserveData.map(i => i.variableDebtTokenAddress), }),
              api.multiCall({ abi: 'erc20:totalSupply', calls: reserveData.map(i => i.stableDebtTokenAddress), }),
            ])
            for (let idx = 0; idx < reserveData.length; idx++) {
              poolBorrowed[idx] = +supplyVariable[idx] + +supplyStable[idx]
            }
          }
        } else {
          for (let idx = 0; idx < reserveData.length; idx++) {
            const data = reserveData[idx]
            poolBorrowed[idx] = +data.totalVariableDebt + +data.totalStableDebt
          }
        }

        return { reserves, reserveData, poolBorrowed }
      }))

      for (let p = 0; p < poolResults.length; p++) {
        const { reserves, reserveData, poolBorrowed } = poolResults[p]
        for (let i = 0; i < reserves.length; i++) {
          reserveAddresses.push(reserves[i])
          aTokenAddresses.push(reserveData[i].aTokenAddress)
          borrowedAmounts.push(poolBorrowed[i])
        }
      }

      return [aTokenAddresses, reserveAddresses, undefined, borrowedAmounts]
    }
  } else {
    validProtocolDataHelpers = dataHelperAddress
  }

  const aTokenMarketData = await api.multiCall({ calls: validProtocolDataHelpers, abi: (abis && abis.getAllATokens) || abi["getAllATokens"], })

  const aTokenAddresses = [];
  const reserveHelpers = []; // data helper each aToken/reserve belongs to
  aTokenMarketData.forEach((aTokensData, i) => {
    aTokensData.forEach((aToken) => {
      aTokenAddresses.push(aToken[1])
      reserveHelpers.push(validProtocolDataHelpers[i])
    })
  });

  if (!aTokenAddresses.length) return [[], [], validProtocolDataHelpers[0], undefined, []]

  const underlyingAddressesData = await api.multiCall({ calls: aTokenAddresses, abi: abi["getUnderlying"], })
  const reserveAddresses = underlyingAddressesData
  return [aTokenAddresses, reserveAddresses, validProtocolDataHelpers[0], undefined, reserveHelpers]
}

async function getTvl(balances, block, chain, v2Atokens, v2ReserveTokens, transformAddress) {
  if (!v2Atokens.length) return
  if (!transformAddress) transformAddress = id => id
  const balanceOfUnderlying = await sdk.api.abi.multiCall({
    calls: v2Atokens.map((aToken, index) => ({
      target: v2ReserveTokens[index],
      params: aToken,
    })),
    abi: "erc20:balanceOf",
    block,
    chain
  });
  sdk.util.sumMultiBalanceOf(balances, balanceOfUnderlying, true, transformAddress)
}

async function getBorrowed(balances, block, chain, v2ReserveTokens, dataHelper, transformAddress, v3 = false, { borrowedAmounts, reserveHelpers } = {}) {
  if (!v2ReserveTokens.length) return balances
  if (!transformAddress) transformAddress = id => id
  if (borrowedAmounts) {
    borrowedAmounts.forEach((amount, idx) => {
      sdk.util.sumSingleBalance(balances, transformAddress(v2ReserveTokens[idx]), amount)
    })
    return balances
  }
  const reserveData = await sdk.api.abi.multiCall({
    // each reserve is queried on the data helper of its own market
    calls: v2ReserveTokens.map((token, i) => ({
      target: reserveHelpers?.[i] ?? dataHelper,
      params: [token],
    })),
    abi: v3 ? abi.getTotalDebt : abi.getHelperReserveData,
    block,
    chain
  });

  reserveData.output.forEach((data, idx) => {
    const quantity = v3 ? data.output : BigNumber(data.output.totalVariableDebt).plus(data.output.totalStableDebt).toFixed(0)
    sdk.util.sumSingleBalance(balances, transformAddress(data.input.params[0]), quantity)
  })
}

function aaveChainTvl(_chain, addressesProviderRegistry, transformAddressRaw, dataHelperAddresses, borrowed, v3 = false, { abis = {}, oracle, blacklistedTokens = [], hasV2LPs = false, } = {}) {
  const blacklistedRegexes = blacklistedTokens.length ? blacklistedTokens.map(i => new RegExp(i, 'i')) : null
  return async (api) => {
    const chain = api.chain
    const block = api.block
    const balances = {}
    const { transformAddress, fixBalances, v2Atokens, v2ReserveTokens, dataHelper, updateBalances, borrowedAmounts, reserveHelpers, } = await getData({ api, oracle, chain, block, addressesProviderRegistry, dataHelperAddresses, transformAddressRaw, abis, v3, })
    if (borrowed) {
      await getBorrowed(balances, block, chain, v2ReserveTokens, dataHelper, transformAddress, v3, { borrowedAmounts, reserveHelpers, });
    } else {
      await getTvl(balances, block, chain, v2Atokens, v2ReserveTokens, transformAddress);
    }
    if (updateBalances) updateBalances(balances)
    fixBalances(balances)
    if (blacklistedRegexes) {
      for (const key in balances) {
        for (let i = 0; i < blacklistedRegexes.length; i++) {
          if (blacklistedRegexes[i].test(key)) {
            delete balances[key]
            break
          }
        }
      }
    }
    if (hasV2LPs) await sumTokens2({ block, resolveLP: true, balances, chain, })
    return balances
  }
}
function aaveExports(_chain, addressesProviderRegistry, transform = undefined, dataHelpers = undefined, { oracle, abis, v3 = false, blacklistedTokens = [], hasV2LPs = false, isInsolvent = false, } = {}) {
  return {
    tvl: aaveChainTvl(_chain, addressesProviderRegistry, transform, dataHelpers, false, v3, { oracle, abis, blacklistedTokens, hasV2LPs, }),
    borrowed: isInsolvent ? async () => ({}) : aaveChainTvl(_chain, addressesProviderRegistry, transform, dataHelpers, true, v3, { oracle, abis, hasV2LPs, blacklistedTokens, })
  }
}

module.exports = {
  methodology: methodologies.lendingMarket,
  aaveChainTvl,
  getV2Reserves,
  getTvl,
  aaveExports,
  getBorrowed,
  aaveV2Export,
  aaveV3Export,
  aaveV4Export,
}

async function getData({ oracle, chain, block, addressesProviderRegistry, dataHelperAddresses, transformAddressRaw, abis, api, v3 }) {

  if (!api)
    api = new sdk.ChainApi({ chain, block })

  const transformAddress = transformAddressRaw || getChainTransform(chain)
  const fixBalances = getFixBalances(chain)
  const [v2Atokens, v2ReserveTokens, dataHelper, borrowedAmounts, reserveHelpers,] = await getV2Reserves(api, addressesProviderRegistry, dataHelperAddresses, { abis, v3, })
  let updateBalances

  if (oracle) {
    const params = { chain, block, target: oracle, }
    const [
      baseCurrency, baseCurrencyUnit, prices,
    ] = await Promise.all([
      sdk.api2.abi.call({ ...params, abi: oracleAbis.BASE_CURRENCY, }),
      sdk.api2.abi.call({ ...params, abi: oracleAbis.BASE_CURRENCY_UNIT, }),
      sdk.api2.abi.call({ ...params, abi: oracleAbis.getAssetsPrices, params: [v2ReserveTokens], }),
    ])

    const baseToken = transformAddress(baseCurrency)
    updateBalances = balances => {
      for (let i = 0; i < v2ReserveTokens.length; i++) {
        const token = `${chain}:${v2ReserveTokens[i].toLowerCase()}`
        if (!balances[token]) continue;
        const balance = balances[token] * prices[i] / baseCurrencyUnit
        delete balances[token]
        sdk.util.sumSingleBalance(balances, baseToken, balance)
      }
      return balances
    }
  }

  return { transformAddress, fixBalances, v2Atokens, v2ReserveTokens, dataHelper, updateBalances, borrowedAmounts, reserveHelpers, }
}

const oracleAbis = {
  BASE_CURRENCY: "address:BASE_CURRENCY",
  BASE_CURRENCY_UNIT: "uint256:BASE_CURRENCY_UNIT",
  getAssetsPrices: "function getAssetsPrices(address[] assets) view returns (uint256[])",
}

function aaveV2Export(registry, { useOracle = false, baseCurrency, baseCurrencyUnit, abis = {}, fromBlock, blacklistedTokens = [], isAaveV3Fork, isInsolvent = false } = {}) {
  const resolvedAbis = isAaveV3Fork && !(abis && abis.getReserveData)
    ? { ...abis, getReserveData: "function getReserveData(address asset) view returns (((uint256 data) configuration, uint128 liquidityIndex, uint128 currentLiquidityRate, uint128 variableBorrowIndex, uint128 currentVariableBorrowRate, uint128 currentStableBorrowRate, uint40 lastUpdateTimestamp, uint16 id, address aTokenAddress, address stableDebtTokenAddress, address variableDebtTokenAddress, address interestRateStrategyAddress, uint128 accruedToTreasury, uint128 unbacked, uint128 isolationModeTotalDebt))" }
    : (abis || {})

  async function tvl(api) {
    const data = await getReservesData(api)
    if (!data.length) return useOracle ? {} : sumTokens2({ tokensAndOwners: [], api, blacklistedTokens })
    const tokensAndOwners = data.map(i => ([i.underlying, i.aTokenAddress]))
    if (!useOracle)
      return sumTokens2({ tokensAndOwners, api, blacklistedTokens })
    const balances = {}
    const res = await api.multiCall({ abi: 'erc20:balanceOf', calls: tokensAndOwners.map(i => ({ target: i[0], params: i[1] })) })

    res.forEach((v, i) => {
      sdk.util.sumSingleBalance(balances, data[i].currency, v * data[i].price, api.chain)
    })
    return balances
  }

  async function borrowed(api) {
    const balances = api.getBalances()
    const data = await getReservesData(api)
    if (!data.length) return balances
    const [supplyVariable, supplyStable] = await Promise.all([
      api.multiCall({
        abi: 'erc20:totalSupply',
        calls: data.map(i => i.variableDebtTokenAddress),
      }),
      api.multiCall({
        abi: 'erc20:totalSupply',
        calls: data.map(i => i.stableDebtTokenAddress),
      }),
    ])
    data.forEach((i, idx) => {
      let value = +supplyVariable[idx] + +supplyStable[idx]
      if (useOracle) {
        sdk.util.sumSingleBalance(balances, i.currency, value * i.price, api.chain)
      } else {
        sdk.util.sumSingleBalance(balances, i.underlying, value, api.chain)
      }
    })
    return sumTokens2({ api, balances })
  }

  async function getReservesData(api) {
    if (fromBlock) return getReservesDataFromBlock(api)
    if (!useOracle) {
      const tokens = await api.call({ abi: abiv2.getReservesList, target: registry })
      if (!tokens.length) return []
      const data = await api.multiCall({ abi: resolvedAbis.getReserveData ?? abiv2.getReserveData, calls: tokens, target: registry, })
      data.forEach((v, i) => v.underlying = tokens[i])
      return data
    }

    const [tokens, addressProvider] = await Promise.all([
      api.call({ abi: abiv2.getReservesList, target: registry }),
      api.call({ abi: abiv2.getAddressesProvider, target: registry }),
    ])
    if (!tokens.length) return []

    const [data, oracle, decimals] = await Promise.all([
      api.multiCall({ abi: resolvedAbis.getReserveData ?? abiv2.getReserveData, calls: tokens, target: registry, }),
      api.call({ abi: abiv2.getPriceOracle, target: addressProvider }),
      api.multiCall({ abi: 'erc20:decimals', calls: tokens }),
    ])
    data.forEach((v, i) => v.underlying = tokens[i])

    const [currency, unit, prices] = await Promise.all([
      baseCurrency ? baseCurrency : api.call({ abi: abiv2.BASE_CURRENCY, target: oracle }),
      baseCurrencyUnit ? baseCurrencyUnit : api.call({ abi: abiv2.BASE_CURRENCY_UNIT, target: oracle }),
      api.call({ abi: abiv2.getAssetsPrices, target: oracle, params: [tokens] }),
    ])

    // const currencyDecimal = await api.call({ abi: 'erc20:decimals', target: currency })
    const currencyDecimal = 18
    prices.forEach((v, i) => {
      data[i].price = (v / unit) / (10 ** (decimals[i] - currencyDecimal))
      data[i].currency = currency
    })
    return data
  }

  async function getReservesDataFromBlock(api) {
    const logs = await getLogs({
      api,
      target: registry,
      topics: ['0x3a0ca721fc364424566385a1aa271ed508cc2c0949c2272575fb3013a163a45f'],
      fromBlock,
      eventAbi: 'event ReserveInitialized (address indexed underlying, address indexed aTokenAddress, address stableDebtTokenAddress, address variableDebtTokenAddress, address interestRateStrategyAddress)',
      onlyArgs: true,
    })
    return logs
  }

  const abiv2 = {
    getReservesList: "address[]:getReservesList",
    getAddressesProvider: "address:getAddressesProvider",
    BASE_CURRENCY: "address:BASE_CURRENCY",
    BASE_CURRENCY_UNIT: "uint256:BASE_CURRENCY_UNIT",
    getPriceOracle: "address:getPriceOracle",
    getAssetsPrices: "function getAssetsPrices(address[]) view returns (uint256[])",
    getReserveData: "function getReserveData(address asset) view returns (tuple(tuple(uint256 data) configuration, uint128 liquidityIndex, uint128 variableBorrowIndex, uint128 currentLiquidityRate, uint128 currentVariableBorrowRate, uint128 currentStableBorrowRate, uint40 lastUpdateTimestamp, address aTokenAddress, address stableDebtTokenAddress, address variableDebtTokenAddress, address interestRateStrategyAddress, uint8 id))",
  }

  return { tvl, borrowed: isInsolvent ? async () => ({}) : borrowed, }
}


function aaveV3Export(config) {
  const baseAbi = {
    getReserveTokensAddresses: "function getReserveTokensAddresses(address asset) view returns (address aTokenAddress, address stableDebtTokenAddress, address variableDebtTokenAddress)",
    getAllReservesTokens: "function getAllReservesTokens() view returns ((string symbol, address tokenAddress)[])",
    getReserveData: "function getReserveData(address asset) view returns (uint256 unbacked, uint256 accruedToTreasuryScaled, uint256 totalAToken, uint256 totalStableDebt, uint256 totalVariableDebt, uint256 liquidityRate, uint256 variableBorrowRate, uint256 stableBorrowRate, uint256 averageStableBorrowRate, uint256 liquidityIndex, uint256 variableBorrowIndex, uint40 lastUpdateTimestamp)",
    getUserReserveData: "function getUserReserveData(address asset, address user) view returns (uint256 currentATokenBalance, uint256 currentStableDebt, uint256 currentVariableDebt, uint256 principalStableDebt, uint256 scaledVariableDebt, uint256 stableBorrowRate, uint256 liquidityRate, uint40 stableRateLastUpdated, bool usageAsCollateralEnabled)",
  };

  const exports = {
    methodology: methodologies.lendingMarket,
  }

  Object.keys(config).forEach(chain => {
    let chainConfig = config[chain]

    let poolDatas
    let abis

    let blacklistedTokens = []
    let blacklistLenders = []
    let isInsolvent = false

    if (chainConfig && typeof chainConfig === 'object' && !Array.isArray(chainConfig)) {
      poolDatas = chainConfig.poolDatas
      abis = chainConfig.abis
      blacklistedTokens = chainConfig.blacklistedTokens || []
      blacklistLenders = chainConfig.blacklist_lenders || []
      isInsolvent = chainConfig.isInsolvent || false
    }

    if (Array.isArray(chainConfig)) poolDatas = chainConfig

    if (typeof chainConfig === 'string') poolDatas = [chainConfig]

    if (!poolDatas) throw new Error(`No poolDatas for ${chain} in aaveV3Export`)

    const chainAbi = abis ? { ...baseAbi, ...abis } : baseAbi
    const blacklistSet = blacklistedTokens.length ? new Set(blacklistedTokens.map(t => t.toLowerCase())) : null


    const fetchReserveData = async (api, poolDatas, isBorrowed) => {
      const reserveTokens = await api.multiCall({ calls: poolDatas, abi: chainAbi.getAllReservesTokens });
      const calls = []

      for (let i = 0; i < poolDatas.length; i++) {
        const pool = poolDatas[i];
        const tokens = reserveTokens[i];
        for (let j = 0; j < tokens.length; j++) {
          calls.push({ target: pool, params: tokens[j].tokenAddress });
        }
      }

      const reserveData = calls.length ? await api.multiCall({ abi: isBorrowed ? chainAbi.getReserveData : chainAbi.getReserveTokensAddresses, calls, }) : []
      let tokensAndOwners = []
      for (let i = 0; i < reserveData.length; i++) {
        const data = reserveData[i]
        const token = calls[i].params
        if (blacklistSet && blacklistSet.has(token.toLowerCase())) continue;
        if (isBorrowed) {
          api.add(token, data.totalVariableDebt)
          api.add(token, data.totalStableDebt)
        } else
          tokensAndOwners.push([token, data.aTokenAddress])
      }

      if (isBorrowed) tokensAndOwners = []  // we still do sumTokens to transform the response
      await sumTokens2({ api, tokensAndOwners, blacklistedTokens })

      // Subtract blacklisted lenders' balances from TVL and borrowed
      if (blacklistLenders.length > 0 && calls.length > 0) {
        // Build pool->token mapping from existing calls to avoid querying wrong pool
        const poolTokenMap = new Map()
        for (let i = 0; i < calls.length; i++) {
          const c = calls[i]
          let tokenSet = poolTokenMap.get(c.target)
          if (!tokenSet) {
            tokenSet = new Set()
            poolTokenMap.set(c.target, tokenSet)
          }
          tokenSet.add(c.params.toLowerCase())
        }

        const blCalls = []
        for (let e = 0; e < blacklistLenders.length; e++) {
          const entry = blacklistLenders[e]
          const entryTokensLower = entry.tokens ? entry.tokens.map(t => t.toLowerCase()) : null
          for (const [pool, tokens] of poolTokenMap) {
            if (entryTokensLower) {
              for (let t = 0; t < entryTokensLower.length; t++) {
                const token = entryTokensLower[t]
                if (tokens.has(token)) {
                  blCalls.push({ target: pool, params: [token, entry.user] })
                }
              }
            } else {
              for (const token of tokens) {
                blCalls.push({ target: pool, params: [token, entry.user] })
              }
            }
          }
        }

        if (blCalls.length > 0) {
          const userData = await api.multiCall({ abi: chainAbi.getUserReserveData, calls: blCalls })
          userData.forEach((data, i) => {
            const token = blCalls[i].params[0]
            if (isBorrowed) {
              const debt = +data.currentStableDebt + +data.currentVariableDebt
              if (debt > 0) api.add(token, -debt)
            } else {
              if (+data.currentATokenBalance > 0)
                api.add(token, -data.currentATokenBalance)
            }
          })
        }
      }

      return api.getBalances()
    }

    exports[chain] = {
      tvl: (api) => fetchReserveData(api, poolDatas),
      borrowed: isInsolvent ? async () => ({}) : (api) => fetchReserveData(api, poolDatas, true),
    }
  })


  return exports
}

function aaveV4Export(config) {
  const abi = {
    getAssetUnderlyingAndDecimals: "function getAssetUnderlyingAndDecimals(uint256) view returns (address, uint8)",
    getAssetTotalOwed: "function getAssetTotalOwed(uint256) view returns (uint256)",
    getAssetCount: "uint256:getAssetCount",
    getSpokeCount: "function getSpokeCount(uint256) view returns (uint256)",
    getSpokeAddress: "function getSpokeAddress(uint256, uint256) view returns (address)",
    getReserveCount: "uint256:getReserveCount",
    getReserve: "function getReserve(uint256) view returns ((address underlying, address hub, uint16 assetId, uint8 decimals, uint24 dynamicConfigKey, uint24 collateralRisk, uint8 flags))",
    getUserSuppliedAssets: "function getUserSuppliedAssets(uint256, address) view returns (uint256)",
    getUserTotalDebt: "function getUserTotalDebt(uint256, address) view returns (uint256)",
  }

  const exports = {
    methodology: methodologies.lendingMarket,
  }

  Object.keys(config).forEach(chain => {
    let chainConfig = config[chain]
    let hubs = Array.isArray(chainConfig) ? chainConfig : chainConfig?.hubs
    if (typeof chainConfig === 'string') hubs = [chainConfig]
    if (!hubs || !hubs.length) throw new Error(`No hubs for ${chain} in aaveV4Export`)

    const isInsolvent = chainConfig.isInsolvent || false
    const blacklistedTokens = chainConfig.blacklistedTokens || []
    const blacklistedUsers = chainConfig.blacklistedUsers || []
    const blacklistedTokenSet = new Set(blacklistedTokens.map(t => t.toLowerCase()))
    const hubSet = new Set(hubs.map(h => h.toLowerCase()))

    async function getHubAssets(api) {
      const assetCounts = await api.multiCall({ abi: abi.getAssetCount, calls: hubs })
      let totalAssets = 0
      for (let i = 0; i < assetCounts.length; i++) totalAssets += Number(assetCounts[i]) || 0
      if (!totalAssets) return []
      const calls = new Array(totalAssets)
      let idx = 0
      for (let i = 0; i < hubs.length; i++) {
        const hub = hubs[i]
        const count = Number(assetCounts[i]) || 0
        for (let assetId = 0; assetId < count; assetId++) {
          calls[idx++] = { target: hub, params: [assetId] }
        }
      }
      const assets = await api.multiCall({ abi: abi.getAssetUnderlyingAndDecimals, calls })
      return assets.map(([underlying], i) => ({ underlying, hub: calls[i].target, assetId: calls[i].params[0] }))
    }

    // User positions live on the spokes, so walk hub -> spokes -> reserves and read each blacklisted user's supply and debt
    async function getBlacklistedPositions(api, hubAssets) {
      if (!blacklistedUsers.length || !hubAssets.length) return []
      const spokeCounts = await api.multiCall({ abi: abi.getSpokeCount, calls: hubAssets.map(({ hub, assetId }) => ({ target: hub, params: [assetId] })) })
      let totalSpokeCalls = 0
      for (let i = 0; i < spokeCounts.length; i++) totalSpokeCalls += Number(spokeCounts[i]) || 0
      if (!totalSpokeCalls) return []

      const spokeCalls = new Array(totalSpokeCalls)
      let sIdx = 0
      for (let i = 0; i < hubAssets.length; i++) {
        const { hub, assetId } = hubAssets[i]
        const count = Number(spokeCounts[i]) || 0
        for (let j = 0; j < count; j++) {
          spokeCalls[sIdx++] = { target: hub, params: [assetId, j] }
        }
      }

      const rawSpokes = await api.multiCall({ abi: abi.getSpokeAddress, calls: spokeCalls })
      const seenSpokes = new Set()
      const spokes = []
      for (let i = 0; i < rawSpokes.length; i++) {
        const spoke = rawSpokes[i]
        if (!spoke) continue
        const key = spoke.toLowerCase()
        if (!seenSpokes.has(key)) {
          seenSpokes.add(key)
          spokes.push(spoke)
        }
      }
      if (!spokes.length) return []

      const reserveCounts = await api.multiCall({ abi: abi.getReserveCount, calls: spokes, permitFailure: true })
      let totalReserveCalls = 0
      for (let i = 0; i < reserveCounts.length; i++) totalReserveCalls += Number(reserveCounts[i]) || 0
      if (!totalReserveCalls) return []

      const reserveCalls = new Array(totalReserveCalls)
      let rIdx = 0
      for (let i = 0; i < spokes.length; i++) {
        const spoke = spokes[i]
        const count = Number(reserveCounts[i]) || 0
        for (let reserveId = 0; reserveId < count; reserveId++) {
          reserveCalls[rIdx++] = { target: spoke, params: [reserveId] }
        }
      }

      const reserves = await api.multiCall({ abi: abi.getReserve, calls: reserveCalls })
      const userCalls = []
      for (let i = 0; i < reserves.length; i++) {
        const { underlying, hub } = reserves[i]
        if (!hubSet.has(hub.toLowerCase())) continue;
        if (blacklistedTokenSet.has(underlying.toLowerCase())) continue;
        const call = reserveCalls[i]
        for (let u = 0; u < blacklistedUsers.length; u++) {
          userCalls.push({ target: call.target, params: [call.params[0], blacklistedUsers[u]], underlying })
        }
      }
      if (!userCalls.length) return []

      const calls = userCalls.map(({ target, params }) => ({ target, params }))
      const [supplied, debt] = await Promise.all([
        api.multiCall({ abi: abi.getUserSuppliedAssets, calls }),
        api.multiCall({ abi: abi.getUserTotalDebt, calls }),
      ])
      return userCalls.map(({ underlying }, i) => ({ underlying, supplied: BigInt(supplied[i]), debt: BigInt(debt[i]) }))
    }

    async function tvl(api) {
      const hubAssets = await getHubAssets(api)
      await sumTokens2({ api, tokensAndOwners: hubAssets.map(({ underlying, hub }) => [underlying, hub]), blacklistedTokens })
      // hub cash = supplies - borrows, so removing a user takes out their supply net of what they borrowed
      const positions = await getBlacklistedPositions(api, hubAssets)
      positions.forEach(({ underlying, supplied, debt }) => api.add(underlying, debt - supplied))
      return api.getBalances()
    }

    async function borrowed(api) {
      const hubAssets = await getHubAssets(api)
      if (hubAssets.length) {
        const owed = await api.multiCall({
          abi: abi.getAssetTotalOwed,
          calls: hubAssets.map(({ hub, assetId }) => ({ target: hub, params: [assetId] })),
        })
        owed.forEach((amount, i) => {
          if (!blacklistedTokenSet.has(hubAssets[i].underlying.toLowerCase())) api.add(hubAssets[i].underlying, amount)
        })
      }
      const positions = await getBlacklistedPositions(api, hubAssets)
      positions.forEach(({ underlying, debt }) => api.add(underlying, -debt))
      return sumTokens2({ api, blacklistedTokens })
    }

    exports[chain] = {
      tvl,
      borrowed: isInsolvent ? async () => ({}) : borrowed,
    }
  })

  return exports
}
