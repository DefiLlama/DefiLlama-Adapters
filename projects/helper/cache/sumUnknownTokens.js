const sdk = require('@defillama/sdk');
const { default: BigNumber } = require('bignumber.js')

const symbol = 'string:symbol'
const token0 = 'address:token0'
const token1 = 'address:token1'
const kslpABI = require('../abis/kslp.js');
const getReserves = 'function getReserves() view returns (uint112 _reserve0, uint112 _reserve1, uint32 _blockTimestampLast)'

const { getChainTransform, stripTokenHeader, getFixBalances, } = require('../portedTokens')
const { getCoreAssets } = require('../tokenMapping')
const { sumTokens2, nullAddress, } = require('../unwrapLPs')
const { isLP, getUniqueAddresses, log } = require('../utils')

async function getLPData({
  block,
  chain = 'ethereum',
  lps = [], // list of token addresses (all need not be LPs, code checks and filters out non LPs)
  allLps = false,   // if set true, assumes all tokens provided as lps are lps and skips validation/filtering
  abis = {},
  lpFilter = isLP,
}) {
  lps = getUniqueAddresses(lps)
  const pairAddresses = allLps ? lps : await getLPList({ lps, chain, block, lpFilter, })
  const pairCalls = pairAddresses.map((pairAddress) => ({ target: pairAddress, }))
  let token0Addresses, token1Addresses

  [token0Addresses, token1Addresses] = await Promise.all([
    sdk.api.abi.multiCall({ abi: abis.token0ABI || token0, chain, calls: pairCalls, block, }).then(({ output }) => output),
    sdk.api.abi.multiCall({ abi: abis.token1ABI || token1, chain, calls: pairCalls, block, }).then(({ output }) => output),
  ]);
  const pairs = {};
  // add token0Addresses
  token0Addresses.forEach((token0Address) =>
    pairs[token0Address.input.target] = {
      token0Address: token0Address.output.toLowerCase(),
    }
  )
  token1Addresses.forEach((token1Address) => {
    if (!pairs[token1Address.input.target]) pairs[token1Address.input.target] = {}
    pairs[token1Address.input.target].token1Address = token1Address.output.toLowerCase()
  })
  return pairs
}

async function getLPList({ lps, chain, block, lpFilter = isLP, cache = {}, }) {
  lps = lps.filter(i => i !== nullAddress)
  if (!cache.symbol) cache.symbol = {}
  lps = lps.filter(i => i)
  const callArgs = lps.filter(i => !cache.symbol[i]).map(t => ({ target: t }));
  (await sdk.api.abi.multiCall({ calls: callArgs, abi: symbol, block, chain, permitFailure: true, })).output
    .forEach(i => cache.symbol[i.input.target] = i.output)
  return lps.filter(i => lpFilter(cache.symbol[i], i, chain))
}

async function getTokenPrices({
  api,
  block,
  chain = 'ethereum',
  abis = {},  // if some protocol uses custom abi instead of standard one
  useDefaultCoreAssets = false,  // use pre-defined list
  coreAssets = [],  // list of tokens that can used as base token to price unknown tokens against (Note: order matters, is there are two LPs for a token, the core asset with a lower index is used)
  blacklist = [],   // list of tokens to ignore/blacklist
  whitelist = [],   // if set, tvl/price is computed only for these tokens
  lps = [], // list of token addresses (all need not be LPs, code checks and filters out non LPs)
  transformAddress, // function for transforming token address to coingecko friendly format
  allLps = false,   // if set true, assumes all tokens provided as lps are lps and skips validation/filtering
  minLPRatio = 0.5, // if a token pool has less that this percent of core asset tokens compared to a token pool with max tokens for a given core asset, this token pool is not used for price calculation
  restrictTokenRatio = 10, // while computing tvl, an unknown token value can max be x times the pool value, default 100 times pool value
  log_coreAssetPrices = [],
  log_minTokenValue = 1e6, // log only if token value is higer than this value, now minimum is set as 1 million
  lpFilter,   // override the default logic for checking if an address is LP based on it's symbol
  token0CallFn,
  token1CallFn,
  reservesCallFn,
  cache = {},
  permitFailure = false, // a pair whose token0/token1/getReserves/totalSupply call fails is left out instead of failing the whole run
}) {
  if (!api)
    api = new sdk.ChainApi({ block, chain, })
  else {
    chain = api.chain
    block = api.block
  }
  if (!cache.pairData) cache.pairData = {}
  let counter = 0
  if (!transformAddress)
    transformAddress = getChainTransform(chain)

  if (!coreAssets.length && useDefaultCoreAssets)
    coreAssets = getCoreAssets(chain)

  coreAssets = coreAssets.map(i => i.toLowerCase())
  blacklist = blacklist.map(i => i.toLowerCase())
  whitelist = whitelist.map(i => i.toLowerCase())
  lps = getUniqueAddresses(lps)
  const pairAddresses = (allLps && !lpFilter) ? lps : await getLPList({ lps, chain, block, lpFilter, cache })
  const pairs = cache.pairData;
  const pairLen = pairAddresses.length
  const pairCalls = new Array(pairLen)
  const token0Calls = []
  const token1Calls = []
  for (let i = 0; i < pairLen; i++) {
    const pairAddress = pairAddresses[i]
    const callObj = { target: pairAddress }
    pairCalls[i] = callObj
    const cachedPair = pairs[pairAddress]
    if (!cachedPair || !cachedPair.token0Address) token0Calls.push(callObj)
    if (!cachedPair || !cachedPair.token1Address) token1Calls.push(callObj)
  }


  let token0Addresses, token1Addresses, reserves

  if (token0CallFn) {
    token0Addresses = token0CallFn({ chain, block, calls: token0Calls, api, })
  } else {
    token0Addresses = api.multiCall({ abi: abis.token0ABI || token0, chain, calls: token0Calls, block, withMetadata: true, permitFailure, })
  }

  if (token1CallFn) {
    token1Addresses = token1CallFn({ chain, block, calls: token1Calls, api })
  } else {
    token1Addresses = api.multiCall({ abi: abis.token1ABI || token1, chain, calls: token1Calls, block, withMetadata: true, permitFailure, })
  }

  if (reservesCallFn) {
    reserves = reservesCallFn({ chain, block, calls: pairCalls, api, })
  } else {
    reserves = api.multiCall({ abi: abis.getReservesABI || getReserves, chain, calls: pairCalls, block, withMetadata: true, permitFailure, })
  }

  [token0Addresses, token1Addresses, reserves] = await Promise.all([token0Addresses, token1Addresses, reserves]);

  if (permitFailure) {
    token0Addresses = token0Addresses.filter(i => i.output)
    token1Addresses = token1Addresses.filter(i => i.output)
    const hasToken0 = new Set(token0Addresses.map(i => i.input.target.toLowerCase()))
    const hasToken1 = new Set(token1Addresses.map(i => i.input.target.toLowerCase()))
    reserves = reserves.filter(i => {
      const pairAddress = i.input.target.toLowerCase()
      const pair = pairs[pairAddress]
      return i.output && (pair?.token0Address || hasToken0.has(pairAddress)) && (pair?.token1Address || hasToken1.has(pairAddress))
    })
  }

  // add token0Addresses
  for (let i = 0; i < token0Addresses.length; i++) {
    const token0Address = token0Addresses[i]
    const pairAddress = token0Address.input.target.toLowerCase()
    let pair = pairs[pairAddress]
    if (!pair) pair = pairs[pairAddress] = {}
    pair.token0Address = token0Address.output.toLowerCase()
  }

  // add token1Addresses
  for (let i = 0; i < token1Addresses.length; i++) {
    const token1Address = token1Addresses[i]
    const pairAddress = token1Address.input.target.toLowerCase()
    let pair = pairs[pairAddress]
    if (!pair) pair = pairs[pairAddress] = {}
    pair.token1Address = token1Address.output.toLowerCase()
  }

  const coreAssetIndexMap = new Map()
  for (let i = 0; i < coreAssets.length; i++) {
    const asset = coreAssets[i]
    if (!coreAssetIndexMap.has(asset)) coreAssetIndexMap.set(asset, i)
  }
  const blacklistSet = blacklist.length ? new Set(blacklist) : null
  const whitelistSet = whitelist.length ? new Set(whitelist) : null
  const hasBlacklist = blacklistSet !== null
  const hasWhitelist = whitelistSet !== null

  const prices = {}
  const priceCandidates = new Map()
  const pairBalances = {}
  let hasPrices = false
  let nonCoreCandidates = null

  for (let i = 0; i < reserves.length; i++) {
    const reserveEntry = reserves[i]
    const pairAddress = reserveEntry.input.target.toLowerCase()
    const pair = pairs[pairAddress]
    let pairBalance = pairBalances[pairAddress]
    if (!pairBalance) pairBalance = pairBalances[pairAddress] = {}
    if (!pair || !pair.token0Address || !pair.token1Address) continue
    const token0Address = pair.token0Address.toLowerCase()
    const token1Address = pair.token1Address.toLowerCase()
    const reserveAmounts = reserveEntry.output
    if (!reserveAmounts) {
      log('missing reserves', pairAddress)
      continue
    }
    if (coreAssetIndexMap.has(token0Address)) {
      if (coreAssetIndexMap.has(token1Address)) {
        addPairBalance(pairBalance, token0Address, Number(reserveAmounts[0]))
        addPairBalance(pairBalance, token1Address, Number(reserveAmounts[1]))
      } else {
        addPairBalance(pairBalance, token0Address, Number(reserveAmounts[0]) * 2)
        if ((!hasBlacklist || !blacklistSet.has(token1Address)) && (!hasWhitelist || whitelistSet.has(token1Address))) {
          setPrice(prices, token1Address, reserveAmounts[0], reserveAmounts[1], token0Address)
          hasPrices = true
        }
      }
    } else if (coreAssetIndexMap.has(token1Address)) {
      addPairBalance(pairBalance, token1Address, Number(reserveAmounts[1]) * 2)
      if ((!hasBlacklist || !blacklistSet.has(token0Address)) && (!hasWhitelist || whitelistSet.has(token0Address))) {
        setPrice(prices, token0Address, reserveAmounts[1], reserveAmounts[0], token1Address)
        hasPrices = true
      }
    } else {
      const isWhitelistedToken0 = !hasBlacklist || !blacklistSet.has(token0Address)
      const isWhitelistedToken1 = !hasBlacklist || !blacklistSet.has(token1Address)
      if (isWhitelistedToken0 && isWhitelistedToken1) {
        addPairBalance(pairBalance, token0Address, Number(reserveAmounts[0]))
        addPairBalance(pairBalance, token1Address, Number(reserveAmounts[1]))
      } else if (isWhitelistedToken0) {
        addPairBalance(pairBalance, token0Address, Number(reserveAmounts[0]) * 2)
      } else if (isWhitelistedToken1) {
        addPairBalance(pairBalance, token1Address, Number(reserveAmounts[1]) * 2)
      }
      if (isWhitelistedToken0 || isWhitelistedToken1) {
        if (nonCoreCandidates === null) nonCoreCandidates = [i]
        else nonCoreCandidates.push(i)
      }
    }
  }

  // set price of tokens that are not directly paired against core assets but with tokens that are paired against core tokens

  if (hasPrices && nonCoreCandidates !== null) {
    for (let j = 0; j < nonCoreCandidates.length; j++) {
      const reserveEntry = reserves[nonCoreCandidates[j]]
      const pairAddress = reserveEntry.input.target.toLowerCase()
      const pair = pairs[pairAddress]
      const token0Address = pair.token0Address.toLowerCase()
      const token1Address = pair.token1Address.toLowerCase()
      const hasPrice0 = prices[token0Address] !== undefined
      const hasPrice1 = prices[token1Address] !== undefined
      if (hasPrice0 === hasPrice1) continue
      const reserveAmounts = reserveEntry.output
      if (!reserveAmounts) {
        log('missing reserves', pairAddress)
        continue
      }
      if (hasPrice0 && (!hasBlacklist || !blacklistSet.has(token0Address))) {
        const pairBalance = {}
        pairBalances[pairAddress] = pairBalance
        addPairBalance(pairBalance, token0Address, Number(reserveAmounts[0]) * 2)
      } else if (hasPrice1 && (!hasBlacklist || !blacklistSet.has(token1Address))) {
        const pairBalance = {}
        pairBalances[pairAddress] = pairBalance
        addPairBalance(pairBalance, token1Address, Number(reserveAmounts[1]) * 2)
      }
    }
  }

  if (!lpFilter && customLPHandlers[chain]) { // we want to handle custom LPs but dont want to end up in recorsive loop, hence this check
    for (const customOptions of Object.values(customLPHandlers[chain])) {
      const options = { ...arguments[0], ...customOptions }
      const { prices: customPrices, pairBalances: customPairBalances, pairs: customPairs } = await getTokenPrices(options)
      // add custom LP data to existing data
      Object.entries(customPairs).forEach(([key, value]) => pairs[key] = value)
      Object.entries(customPrices).forEach(([key, value]) => prices[key] = value)
      Object.entries(customPairBalances).forEach(([key, value]) => pairBalances[key] = value)
    }
  }

  filterPrices(prices)
  const balances = {}
  const hasLogPrices = log_coreAssetPrices.length > 0
  for (const key in pairBalances) {
    addBalances(pairBalances[key], balances, { pairAddress: key })
  }
  normalizeNumericBalances(balances)
  const fixBalances = getFixBalances(chain)
  fixBalances(balances)

  return {
    pairs,
    updateBalances,
    pairBalances,
    prices,
    balances,
  }

  function selectBestCandidate(candidates, maxCoreTokens) {
    let best = null
    let bestIndex = Infinity
    for (const entry of candidates.values()) {
      const coreAmt = entry[0]
      const coreAsset = entry[2]
      if (maxCoreTokens) {
        const maxAmt = maxCoreTokens[coreAsset]
        if (!(maxAmt > 0)) continue
        const lpRatio = coreAmt * 100 / maxAmt
        if (lpRatio < minLPRatio) continue
      }
      const idx = coreAssetIndexMap.get(coreAsset) ?? Infinity
      if (
        best === null ||
        idx < bestIndex ||
        (idx === bestIndex && coreAmt > best[0])
      ) {
        best = entry
        bestIndex = idx
      }
    }
    return best
  }

  function setPrice(prices, address, coreAmount, tokenAmount, coreAsset) {
    const tokenAmtNum = Number(tokenAmount)
    const coreAmtNum = Number(coreAmount)
    if (!(tokenAmtNum > 0) || !(coreAmtNum > 0) || !Number.isFinite(coreAmtNum)) return
    const candidates = priceCandidates.get(address)
    if (candidates !== undefined) {
      const prevForCore = candidates.get(coreAsset)
      if (prevForCore !== undefined && coreAmtNum <= prevForCore[0]) return
      candidates.set(coreAsset, [coreAmtNum, coreAmtNum / tokenAmtNum, coreAsset, tokenAmtNum])
      const best = selectBestCandidate(candidates)
      if (best) prices[address] = best
      return
    }
    const existing = prices[address]
    if (existing !== undefined) {
      const currentCoreAsset = existing[2]
      if (currentCoreAsset === coreAsset) {
        if (coreAmtNum <= existing[0]) return
        prices[address] = [coreAmtNum, coreAmtNum / tokenAmtNum, coreAsset, tokenAmtNum]
        return
      }
      const multiCandidates = new Map()
      multiCandidates.set(currentCoreAsset, existing)
      multiCandidates.set(coreAsset, [coreAmtNum, coreAmtNum / tokenAmtNum, coreAsset, tokenAmtNum])
      priceCandidates.set(address, multiCandidates)
      const best = selectBestCandidate(multiCandidates)
      if (best) prices[address] = best
      return
    }
    prices[address] = [coreAmtNum, coreAmtNum / tokenAmtNum, coreAsset, tokenAmtNum]
  }

  function getAssetPrice(asset) {
    const assetIndex = coreAssetIndexMap.get(asset.toLowerCase()) ?? -1
    if (assetIndex === -1 || !log_coreAssetPrices[assetIndex]) return 1 / 1e18
    return log_coreAssetPrices[assetIndex]
  }

  // perLPBalances: optional object that is filled with what each resolved LP added, keyed by LP address
  async function updateBalances(balances, { resolveLP = true, skipConversion = false, onlyLPs = false, perLPBalances, } = {}) {
    let lpAddresses = []  // if some of the tokens in balances are LP tokens, we resolve those as well
    log('---updating balances-----')
    const finalBalances = onlyLPs ? {} : balances
    counter = 0
    const balanceEntries = Object.entries(balances)
    for (let i = 0; i < balanceEntries.length; i++) {
      const address = balanceEntries[i][0]
      const amount = balanceEntries[i][1] ?? 0
      const token = stripTokenHeader(address)
      const price = prices[token];
      if (pairBalances[token]) {
        lpAddresses.push(token)
        continue;
      }
      if (!price || skipConversion) continue;
      let tokenAmount = price[1] * +amount
      const coreAsset = price[2]
      const tokensInLP = price[3]
      const coreTokenAmountInLP = price[0]
      const maxAllowedAmount = coreTokenAmountInLP * restrictTokenRatio
      // if (tokenAmount * getAssetPrice(coreAsset) > log_minTokenValue)
      //   sdk.log(`[converting balances] token vaule (in millions): ${(tokenAmount * getAssetPrice(coreAsset) / 1e6).toFixed(4)}, token value higher than pool: ${+amount > +tokensInLP} token: ${token} counter: ${++counter}`)

      if (tokenAmount > maxAllowedAmount) {// use token amount in pool if balances amount is higher than amount in pool
        log(`[converting balances]  Value to LP ratio: ${tokenAmount / tokensInLP} token: ${token} counter: ${++counter}`)
        sdk.util.sumSingleBalance(balances, transformAddress(coreAsset), BigNumber(maxAllowedAmount).toFixed(0))
        balances[address] = BigNumber((tokenAmount - maxAllowedAmount) / price[1]).toFixed(0)
      } else {
        sdk.util.sumSingleBalance(balances, transformAddress(coreAsset), BigNumber(tokenAmount).toFixed(0))
        delete balances[address]
      }
    }

    if (!resolveLP) {
      normalizeNumericBalances(balances)
      fixBalances(balances)
      return balances
    }

    if (lpAddresses.length) {
      const totalBalances = (await sdk.api.abi.multiCall({
        abi: 'erc20:totalSupply', calls: lpAddresses.map(i => ({ target: i })), block, chain, permitFailure,
      })).output

      totalBalances.forEach((item) => {
        if (permitFailure && item.output == null) return;
        const token = item.input.target
        const address = transformAddress(token)
        const ratio = +item.output > 0 ? (+(balances[address]) || 0) / +item.output : 0
        if (perLPBalances) {
          const lpBalances = perLPBalances[token] = {}
          addBalances(pairBalances[token], lpBalances, { ratio, pairAddress: token, skipConversion, })
          normalizeNumericBalances(lpBalances)
          Object.entries(lpBalances).forEach(([key, value]) => sdk.util.sumSingleBalance(finalBalances, key, value))
        } else
          addBalances(pairBalances[token], finalBalances, { ratio, pairAddress: token, skipConversion, })
        delete balances[address]
      })
    }

    normalizeNumericBalances(finalBalances)
    fixBalances(finalBalances)
    return finalBalances
  }

  function onCapExceeded(ratioVal, pairAddress, address, ratio) {
    log(`[converting balances]  Value to LP ratio: ${ratioVal} LP Address: ${pairAddress} ratio: ${ratio} token: ${address} counter: ${++counter}`)
  }

  function onLargeBalance(address, pairAddress, amount, ratio) {
    sdk.log(`[resolve LP balance] token vaule (in millions): ${(+amount * getAssetPrice(address) * ratio / 1e6).toFixed(4)}, LP Address: ${pairAddress}  core token: ${address} ratio: ${ratio} counter: ${++counter}`)
  }

  function addBalances(balances, finalBalances, { skipConversion = false, pairAddress, ratio = 1 }) {
    if (ratio > 1) {
      console.log(`There is bug in the code. Pair address: ${pairAddress}, ratio: ${ratio}`)
      ratio = 1
    }
    if (!skipConversion && hasPrices) {
      const entries = Object.entries(balances)
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i]
        addSingleBalanceEntry(balances, finalBalances, entry[0], entry[1], skipConversion, pairAddress, ratio, prices, restrictTokenRatio, transformAddress, coreAssetIndexMap, getAssetPrice, hasLogPrices, log_minTokenValue, onCapExceeded, onLargeBalance)
      }
    } else {
      for (const address in balances) {
        addSingleBalanceEntry(balances, finalBalances, address, balances[address], skipConversion, pairAddress, ratio, prices, restrictTokenRatio, transformAddress, coreAssetIndexMap, getAssetPrice, hasLogPrices, log_minTokenValue, onCapExceeded, onLargeBalance)
      }
    }
  }

  // If we fetch prices from pools with low liquidity, the value of tokens can be absurdly high, so we set a threshold that if we are using a core asset to determine price,
  // the amount of said core asset in a pool from which price is fetched must be at least 0.5% of the amount of core asset tokens in pool with highest core asset tokens
  function filterPrices(prices) {
    const maxCoreTokens = {}
    for (const token in prices) {
      const entry = prices[token]
      const amount = +entry[0]
      const coreAsset = entry[2]
      if (!maxCoreTokens[coreAsset] || maxCoreTokens[coreAsset] < amount)
        maxCoreTokens[coreAsset] = amount
    }
    for (const candidates of priceCandidates.values()) {
      for (const entry of candidates.values()) {
        const amount = +entry[0]
        const coreAsset = entry[2]
        if (!maxCoreTokens[coreAsset] || maxCoreTokens[coreAsset] < amount)
          maxCoreTokens[coreAsset] = amount
      }
    }

    for (const token in prices) {
      const candidates = priceCandidates.get(token)
      if (candidates !== undefined) {
        const current = prices[token]
        const prevForCore = candidates.get(current[2])
        if (prevForCore === undefined || current[0] > prevForCore[0]) {
          candidates.set(current[2], current)
        }
        const best = selectBestCandidate(candidates, maxCoreTokens)
        if (best !== null) prices[token] = best
        else delete prices[token]
      } else {
        const priceArry = prices[token]
        const amount = +priceArry[0]
        const coreAsset = priceArry[2]
        if (!maxCoreTokens[coreAsset]) throw new Error('there is bug in the code')
        const lpRatio = amount * 100 / maxCoreTokens[coreAsset]
        if (lpRatio < minLPRatio) delete prices[token] // current pool has less than 0.5% of tokens compared to pool with highest number of core tokens
      }
    }
  }
}

async function sumUnknownTokens({ api, tokensAndOwners = [], balances,
  coreAssets = [], owner, tokens, chain = 'ethereum', block, restrictTokenRatio, blacklist = [], skipConversion = false, onlyLPs, minLPRatio,
  log_coreAssetPrices = [], log_minTokenValue = 1e6, owners = [], lps = [], useDefaultCoreAssets = false, cache = {}, resolveLP = false, abis,
  ownerTokens = [], allLps = false,
}) {
  if (api) {
    chain = api.chain ?? chain
    block = api.block ?? block
    if (!balances) balances = api.getBalances()
  } else if (!balances) {
    balances = {}
  }
  if (!coreAssets.length && useDefaultCoreAssets)
    coreAssets = getCoreAssets(chain)
  blacklist = getUniqueAddresses(blacklist)
  if (!tokensAndOwners.length)
    if (owners.length)
      tokensAndOwners = owners.map(o => tokens.map(t => [t, o])).flat()
    else if (owner)
      tokensAndOwners = tokens.map(t => [t, owner])
    else if (ownerTokens.length)
      ownerTokens.forEach(([tokens, owner]) => tokens.forEach(i => tokensAndOwners.push([i, owner])))
  if (blacklist.length) {
    const blacklistSet = new Set(blacklist)
    tokensAndOwners = tokensAndOwners.filter(t => !blacklistSet.has(t[0]))
  }
  await sumTokens2({ api, balances, chain, block, tokensAndOwners, skipFixBalances: true, resolveLP, abis })
  const { updateBalances, } = await getTokenPrices({ cache, coreAssets, lps: [...tokensAndOwners.map(t => t[0]), ...lps,], chain, block, restrictTokenRatio, blacklist, log_coreAssetPrices, log_minTokenValue, minLPRatio, abis, allLps, })
  await updateBalances(balances, { skipConversion, onlyLPs })
  const fixBalances = getFixBalances(chain)
  fixBalances(balances)
  return balances
}

// sushi constant product LP
const SCPLP = {
  lpFilter: (symbol, addr, chain) => symbol === 'SCPLP',
  abis: {
    getReservesABI: "function getAssets() external view returns (uint _reserve0, uint _reserve1)",
  },
}
const syncswap = {
  lpFilter: (symbol, addr, chain) => ['scroll', 'era'].includes(chain) && /(cSLP|sSLP)$/.test(symbol),
  abis: {
    getReservesABI: "function getReserves() external view returns (uint _reserve0, uint _reserve1)",
  },
}
const MAX_SAFE_INT = Number.MAX_SAFE_INTEGER
const DEFAULT_ASSET_PRICE = 1 / 1e18

function addPairBalance(pairBalance, token, val) {
  if (token && token.trim() !== '' && Number.isFinite(val) && val !== 0 && pairBalance[token] === undefined) {
    pairBalance[token] = val
  } else {
    sdk.util.sumSingleBalance(pairBalance, token, val)
  }
}

function normalizeNumericBalances(balancesObj) {
  for (const key in balancesObj) {
    const val = balancesObj[key]
    if (typeof val === 'number') balancesObj[key] = String(val)
    else if (typeof val === 'bigint') balancesObj[key] = val.toString()
  }
}

function addSingleBalanceEntry(
  balances,
  finalBalances,
  address,
  rawAmount,
  skipConversion,
  pairAddress,
  ratio,
  prices,
  restrictTokenRatio,
  transformAddress,
  coreAssetIndexMap,
  getAssetPrice,
  hasLogPrices,
  log_minTokenValue,
  onCapExceeded,
  onLargeBalance
) {
  const amount = rawAmount === undefined ? 0 : rawAmount
  const price = prices[address];
  // const price =  undefined; // NOTE: this is disabled till, we add a safeguard to limit LP manipulation to inflate token price, like mimimum core asset liquidity to be 10k
  if (price && !skipConversion) {
    const coreTokenAmountInLP = price[0]
    const coreAsset = price[2]
    const tokensInLP = price[3]
    let tokenAmount = price[1] * +amount
    const maxAllowedAmount = coreTokenAmountInLP * restrictTokenRatio
    // if (tokenAmount * getAssetPrice(coreAsset) * ratio > log_minTokenValue)
    //   sdk.log(`[resolve LP balance] token vaule (in millions): ${(tokenAmount * getAssetPrice(coreAsset) * ratio / 1e6).toFixed(4)}, token value higher than pool: ${+amount > +tokensInLP} LP Address: ${pairAddress} token: ${address} ratio: ${ratio} counter: ${++counter}`)

    if (tokenAmount > maxAllowedAmount) {// use token amount in pool if balances amount is higher than amount in pool
      onCapExceeded(tokenAmount / tokensInLP, pairAddress, address, ratio)
      sdk.util.sumSingleBalance(balances, transformAddress(coreAsset), BigNumber(maxAllowedAmount * ratio).toFixed(0))
    } else {
      sdk.util.sumSingleBalance(balances, transformAddress(coreAsset), BigNumber(tokenAmount * ratio).toFixed(0))
    }
  } else {
    if (hasLogPrices) {
      if (coreAssetIndexMap.has(address) && +amount * getAssetPrice(address) * ratio > log_minTokenValue)
        onLargeBalance(address, pairAddress, amount, ratio)
    } else if (+amount * DEFAULT_ASSET_PRICE * ratio > log_minTokenValue && coreAssetIndexMap.has(address)) {
      onLargeBalance(address, pairAddress, amount, ratio)
    }
    const transformedKey = transformAddress(address)
    if (ratio === 1 && typeof amount === 'number' && Number.isInteger(amount) && Math.abs(amount) <= 1e12) {
      const prev = finalBalances[transformedKey]
      if (prev === undefined) {
        finalBalances[transformedKey] = amount
      } else if (typeof prev === 'number') {
        const next = prev + amount
        finalBalances[transformedKey] = Math.abs(next) <= MAX_SAFE_INT ? next : BigInt(prev) + BigInt(amount)
      } else if (typeof prev === 'bigint') {
        finalBalances[transformedKey] = prev + BigInt(amount)
      } else {
        sdk.util.sumSingleBalance(finalBalances, transformedKey, String(amount))
      }
    } else {
      const prevVal = finalBalances[transformedKey]
      if (typeof prevVal === 'number' && Number.isInteger(prevVal)) {
        finalBalances[transformedKey] = String(prevVal)
      }
      sdk.util.sumSingleBalance(finalBalances, transformedKey, BigNumber(+amount * ratio).toFixed(0))
    }
  }
}

const customLPHandlers = {
  kava: { SCPLP, },
  klaytn: {
    kslp: {
      lpFilter: (symbol, addr, chain) => chain === 'klaytn' && symbol === 'KSLP',
      abis: {
        getReservesABI: kslpABI.getCurrentPool,
        token0ABI: kslpABI.tokenA,
        token1ABI: kslpABI.tokenB,
      },
    }
  },
  scroll: { syncswap, },
  era: { syncswap, },
}

module.exports = {
  getTokenPrices, sumUnknownTokens, getLPData, getLPList,
}