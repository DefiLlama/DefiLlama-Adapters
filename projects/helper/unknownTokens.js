
const sdk = require('@defillama/sdk');
const masterchefAbi = require('./abis/masterchef.json')
const { getChainTransform, getFixBalances, transformBalances, } = require('./portedTokens')
const { getCoreAssets } = require('./tokenMapping')
const { sumTokens, sumTokens2, nullAddress, } = require('./unwrapLPs')
const { vestingHelper } = require('./cache/vestingHelper')
const { getTokenPrices, sumUnknownTokens, getLPData, } = require('./cache/sumUnknownTokens')
const { getUniTVL } = require('./cache/uniswap')


function uniTvlExports(config, commonOptions = {}) {
  function staking(stakingContract, stakingToken) {
    if (!Array.isArray(stakingContract)) stakingContract = [stakingContract]
    if (!Array.isArray(stakingToken)) stakingToken = [stakingToken]
    return (api) => api.sumTokens({ owners: stakingContract, tokens: stakingToken, })
  }

  const exportsObj = {
    misrepresentedTokens: !commonOptions.useDefaultCoreAssets,
  }
  for (const chain in config) {
    if (!Object.hasOwn(config, chain)) continue
    exportsObj[chain] = {
      tvl: getUniTVL({ chain, factory: config[chain], useDefaultCoreAssets: true, ...commonOptions })
    }
  }
  if (commonOptions.hallmarks) exportsObj.hallmarks = commonOptions.hallmarks
  if (commonOptions.deadFrom) exportsObj.deadFrom = commonOptions.deadFrom
  if (commonOptions.staking && typeof commonOptions.staking === 'object') {
    for (const chain in commonOptions.staking) {
      if (!Object.hasOwn(commonOptions.staking, chain)) continue
      if (!exportsObj[chain]) exportsObj[chain] = {}
      exportsObj[chain].staking = staking(...commonOptions.staking[chain])
    }
  }
  return exportsObj
}

function unknownTombs({ token = [], shares = [], rewardPool = [], masonry = [], lps, chain = "ethereum", coreAssets = [],
  useDefaultCoreAssets = false, }) {
  let getPrices
  let getPricesBlock
  if (!coreAssets.length && useDefaultCoreAssets)
    coreAssets = getCoreAssets(chain)

  if (!Array.isArray(shares) && typeof shares === 'string')
    shares = [shares]
  if (!Array.isArray(masonry) && typeof masonry === 'string')
    masonry = [masonry]
  if (!Array.isArray(rewardPool) && typeof rewardPool === 'string')
    rewardPool = [rewardPool]
  if (!Array.isArray(token) && typeof token === 'string')
    token = [token]

  function fetchPrices(block) {
    if (!getPrices || getPricesBlock !== block) {
      getPricesBlock = block
      const promise = getTokenPrices({ block, chain, lps, coreAssets, allLps: true }).catch(err => {
        if (getPrices === promise) {
          getPrices = null
          getPricesBlock = undefined
        }
        throw err
      })
      getPrices = promise
    }
    return getPrices
  }

  const pool2 = async (timestamp, _block, chainBlocks) => {
    let balances = {};
    const block = chainBlocks[chain]
    const { updateBalances } = await fetchPrices(block)

    const tao = new Array(lps.length * rewardPool.length)
    let idx = 0
    for (let i = 0; i < lps.length; i++)
      for (let j = 0; j < rewardPool.length; j++)
        tao[idx++] = [lps[i], rewardPool[j]]

    await sumTokens(balances, tao, block, chain, undefined, { resolveLP: true, skipFixBalances: true })
    const fixBalances = getFixBalances(chain)
    await updateBalances(balances)
    fixBalances(balances)
    return balances
  }

  const staking = async (timestamp, _block, chainBlocks) => {
    let balances = {};
    const block = chainBlocks[chain]
    const { updateBalances } = await fetchPrices(block)

    const tao = new Array(shares.length * masonry.length)
    let idx = 0
    for (let i = 0; i < shares.length; i++)
      for (let j = 0; j < masonry.length; j++)
        tao[idx++] = [shares[i], masonry[j]]
    // token.forEach(t => masonry.forEach(owner => tao.push([t, owner])))

    await sumTokens(balances, tao, block, chain, undefined, { skipFixBalances: true })
    const fixBalances = getFixBalances(chain)
    await updateBalances(balances)
    fixBalances(balances)
    return balances
  }

  return {
    misrepresentedTokens: true,
    [chain]: {
      tvl: async () => ({}),
      staking,
      pool2
    }
  }
}

function pool2({ stakingContract, lpToken, chain, transformAddress, coreAssets = [], useDefaultCoreAssets = false, }) {
  if (!coreAssets.length && useDefaultCoreAssets)
    coreAssets = getCoreAssets(chain)

  return async (api) => {
    const chain = api.chain
    const block = api.block
    if (!transformAddress)
      transformAddress = getChainTransform(chain)

    const balances = await sumTokens({}, [[lpToken, stakingContract]], block, chain, transformAddress, { resolveLP: true })
    const { updateBalances } = await getTokenPrices({ block, chain, transformAddress, coreAssets, lps: [lpToken], allLps: true, })

    await updateBalances(balances, { resolveLP: false, })
    const fixBalances = getFixBalances(chain)
    fixBalances(balances)
    return balances
  }
}

function sumTokensExport({ tokensAndOwners = [],
  coreAssets = [], owner, tokens, restrictTokenRatio, blacklist = [], skipConversion = false, onlyLPs, minLPRatio,
  log_coreAssetPrices = [], log_minTokenValue = 1e6, owners = [], lps = [], useDefaultCoreAssets = false, abis,
}) {
  return (api) => sumUnknownTokens({ api, tokensAndOwners, onlyLPs, minLPRatio, coreAssets, owner, tokens, restrictTokenRatio, blacklist, skipConversion, log_coreAssetPrices, log_minTokenValue, owners, lps, useDefaultCoreAssets, abis, })
}

function staking({ tokensAndOwners = [],
  coreAssets = [], owner, tokens, restrictTokenRatio, blacklist = [], skipConversion = false, onlyLPs, minLPRatio,
  log_coreAssetPrices = [], log_minTokenValue = 1e6, owners = [], lps = [], useDefaultCoreAssets = false,
}) {

  return async (api) => {
    const { chain, block } = api
    if (!coreAssets.length && useDefaultCoreAssets)
      coreAssets = getCoreAssets(chain)

    const balances = await sumTokens2({ api, owner, tokensAndOwners, owners, tokens, blacklistedTokens: blacklist, })
    const allLps = new Array(tokensAndOwners.length + lps.length)
    for (let i = 0; i < tokensAndOwners.length; i++) allLps[i] = tokensAndOwners[i][0]
    for (let i = 0; i < lps.length; i++) allLps[tokensAndOwners.length + i] = lps[i]
    const { updateBalances, pairBalances, prices, } = await getTokenPrices({ coreAssets, lps: allLps, chain, block, restrictTokenRatio, blacklist, log_coreAssetPrices, log_minTokenValue, minLPRatio })
    // sdk.log(prices, pairBalances, balances)
    await updateBalances(balances, { skipConversion, onlyLPs })
    const fixBalances = getFixBalances(chain)
    fixBalances(balances)
    return balances
  }
}

function masterchefExports({ chain, masterchef, coreAssets = [], nativeTokens = [], lps = [], nativeToken, poolInfoABI = masterchefAbi.poolInfo, poolLengthAbi = masterchefAbi.poolLength, getToken = output => output.lpToken, blacklistedTokens = [], useDefaultCoreAssets = true, }) {
  if (!coreAssets.length && useDefaultCoreAssets)
    coreAssets = getCoreAssets(chain)
  const allTvl = new Map()
  const mergedNativeTokens = nativeToken ? nativeTokens.concat(nativeToken) : nativeTokens
  const nativeTokenSet = new Set()
  for (let i = 0; i < mergedNativeTokens.length; i++) {
    nativeTokenSet.add(mergedNativeTokens[i].toLowerCase())
  }

  async function getAllTVL(block) {
    let promise = allTvl.get(block)
    if (!promise) {
      promise = getTVL().catch(err => {
        if (allTvl.get(block) === promise) allTvl.delete(block)
        throw err
      })
      allTvl.set(block, promise)
    }
    return promise

    async function getTVL() {
      const transform = getChainTransform(chain)
      const fixBalances = getFixBalances(chain)
      const balances = {
        tvl: {},
        staking: {},
        pool2: {},
      }
      const { output: length } = await sdk.api.abi.call({
        target: masterchef,
        abi: poolLengthAbi,
        chain, block,
      })

      const calls = length > 0 ? new Array(length) : []
      for (let i = 0; i < length; i++) calls[i] = { params: [i] }
      const { output: data } = await sdk.api.abi.multiCall({
        target: masterchef,
        abi: poolInfoABI,
        calls,
        chain, block,
      })

      const tokens = new Array(data.length)
      for (let i = 0; i < data.length; i++) {
        tokens[i] = getToken(data[i].output).toLowerCase()
      }
      // blacklisted tokens are left out of the balances below, so they must not be probed as LPs either
      const blacklistedSet = new Set()
      for (let i = 0; i < blacklistedTokens.length; i++) {
        blacklistedSet.add(blacklistedTokens[i].toLowerCase())
      }
      const tokenLPs = []
      for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i]
        if (!nativeTokenSet.has(token) && !blacklistedSet.has(token)) {
          tokenLPs.push(token)
        }
      }
      const tempBalances = await sumTokens2({ chain, block, owner: masterchef, tokens, transformAddress: a => a, blacklistedTokens, skipFixBalances: true, permitFailure: true, })
      for (const token of nativeTokenSet) {
        const bal = tempBalances[token]
        if (bal) sdk.util.sumSingleBalance(balances.staking, transform(token), bal)
        delete tempBalances[token]
      }

      const { updateBalances, pairs, } = await getTokenPrices({ lps: lps.length ? tokenLPs.concat(lps) : tokenLPs, coreAssets, block, chain, minLPRatio: 0.001, })
      for (const token in tempBalances) {
        if (!Object.hasOwn(tempBalances, token)) continue
        const balance = tempBalances[token]
        const pair = pairs[token]
        if (pair && (nativeTokenSet.has(pair.token0Address) || nativeTokenSet.has(pair.token1Address))) {
          sdk.util.sumSingleBalance(balances.pool2, transform(token), balance)
        } else {
          sdk.util.sumSingleBalance(balances.tvl, transform(token), balance)
        }
      }

      for (const key of ['tvl', 'staking', 'pool2']) {
        const bal = balances[key]
        await updateBalances(bal)
        fixBalances(bal)
      }

      return balances
    }
  }

  async function tvl(_, _b, { [chain]: block }) {
    return (await getAllTVL(block)).tvl
  }

  async function pool2(_, _b, { [chain]: block }) {
    return (await getAllTVL(block)).pool2
  }

  async function staking(_, _b, { [chain]: block }) {
    return (await getAllTVL(block)).staking
  }

  return {
    misrepresentedTokens: true,
    [chain]: {
      tvl, pool2, staking
    }
  }
}

const yieldApis = {
  balance: "uint256:balance",
  token: "address:token",
}

async function yieldHelper({ chain = 'ethereum', block, coreAssets = [], blacklist = [], whitelist = [], vaults = [], transformAddress,
  useDefaultCoreAssets = false, balanceAPI = yieldApis.balance, tokenAPI = yieldApis.token, api,
  restrictTokenRatio, // while computing tvl, an unknown token value can max be x times the pool value, default 100 times pool value
}) {
  if (api) {
    chain = api.chain
    block = api.block
  }
  if (!coreAssets.length && useDefaultCoreAssets)
    coreAssets = getCoreAssets(chain)

  if (!transformAddress)
    transformAddress = getChainTransform(chain)

  const calls = new Array(vaults.length)
  for (let i = 0; i < vaults.length; i++) calls[i] = { target: vaults[i] }
  const [{ output: balanceRes = [] }, { output: targets = [] }] = await Promise.all([
    sdk.api.abi.multiCall({
      abi: balanceAPI,
      calls,
      chain, block,
    }),
    sdk.api.abi.multiCall({
      abi: tokenAPI,
      calls,
      chain, block,
    }),
  ])
  const tokens = new Array(targets.length)
  for (let i = 0; i < targets.length; i++) tokens[i] = targets[i]?.output
  const { updateBalances } = await getTokenPrices({ chain, block, lps: tokens, coreAssets, blacklist, whitelist, transformAddress, restrictTokenRatio, useDefaultCoreAssets, })
  let balances = {}
  for (let i = 0; i < balanceRes.length; i++) {
    sdk.util.sumSingleBalance(balances, transformAddress(tokens[i]), balanceRes[i]?.output)
  }
  await updateBalances(balances)
  return transformBalances(chain, balances)
}

function uniTvlExport(chain, factory, options = {}) {
  const exportsObj = {
    misrepresentedTokens: !options.useDefaultCoreAssets,
    [chain]: { tvl: getUniTVL({ chain, factory, useDefaultCoreAssets: true, ...options }) }
  }
  return exportsObj
}

// Default ABI for CLM vaults that expose wants() => (token0, token1) and balances() => (amount0, amount1)
const pairApis = {
  balances: 'function balances() view returns (uint256 amount0, uint256 amount1)',
  wants: 'function wants() view returns (address token0, address token1)',
}

// Helper for CLM-style vaults (wants() + balances()) returning two tokens and two balances
async function yieldHelperPair({
  chain = 'ethereum', block, coreAssets = [], blacklist = [], whitelist = [], vaults = [], transformAddress,
  useDefaultCoreAssets = false,
  balanceAPI = pairApis.balances,
  tokenAPI = pairApis.wants,
  restrictTokenRatio,
}) {

  if (!balanceAPI || !tokenAPI)
    throw new Error('yieldHelperPair requires both balanceAPI and tokenAPI')

  if (!coreAssets.length && useDefaultCoreAssets)
    coreAssets = getCoreAssets(chain)

  if (!transformAddress)
    transformAddress = getChainTransform(chain)

  const calls = new Array(vaults.length)
  for (let i = 0; i < vaults.length; i++) calls[i] = { target: vaults[i] }

  const [{ output: balanceRes = [] }, { output: tokenRes = [] }] = await Promise.all([
    sdk.api.abi.multiCall({ abi: balanceAPI, calls, chain, block }),
    sdk.api.abi.multiCall({ abi: tokenAPI, calls, chain, block }),
  ])

  const allTokens = new Array(balanceRes.length * 2)
  const allBalances = new Array(balanceRes.length * 2)
  let count = 0

  for (let i = 0; i < balanceRes.length; i++) {
    const balOut = balanceRes[i]?.output
    const tokensObj = tokenRes[i]?.output || {}

    const token0 = tokensObj.token0 ?? tokensObj[0]
    const token1 = tokensObj.token1 ?? tokensObj[1]

    const amount0 = balOut?.amount0 ?? balOut?.[0] ?? 0
    const amount1 = balOut?.amount1 ?? balOut?.[1] ?? 0

    if (token0) {
      allTokens[count] = token0
      allBalances[count++] = amount0
    }
    if (token1) {
      allTokens[count] = token1
      allBalances[count++] = amount1
    }
  }
  allTokens.length = count
  allBalances.length = count

  const { updateBalances } = await getTokenPrices({ chain, block, lps: allTokens, coreAssets, blacklist, whitelist, transformAddress, restrictTokenRatio, useDefaultCoreAssets, })

  const balances = {}
  for (let idx = 0; idx < count; idx++) {
    sdk.util.sumSingleBalance(balances, transformAddress(allTokens[idx]), allBalances[idx])
  }

  await updateBalances(balances)
  return transformBalances(chain, balances)
}

// --------------------------------------------------------------------------

module.exports = {
  nullAddress,
  getTokenPrices,
  getUniTVL,
  unknownTombs,
  pool2,
  getLPData,
  masterchefExports,
  vestingHelper,
  sumUnknownTokens,
  staking,
  sumTokensExport,
  yieldHelper,
  uniTvlExport,
  uniTvlExports,
  yieldHelperPair,
};