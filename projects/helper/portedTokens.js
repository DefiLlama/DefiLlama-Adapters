const sdk = require("@defillama/sdk");
const BigNumber = require("bignumber.js");
const {
  normalizeAddress,
  caseSensitiveChains,
  getCoreAssets,
  stripTokenHeader,
  transformTokens,
  fixBalancesTokens,
  ibcChains,
} = require('./tokenMapping');
const { svmChains } = require("./svmChainConfig");

const SLASH_RE = /\//g;
const DIGITS_RE = /^\d+$/;
const caseSensitiveChainsSet = new Set(caseSensitiveChains);
const directPrefixChains = new Set([...ibcChains, 'ton', 'mvc', 'defichain', 'waves']);
const directAddrChains = new Set(['kava', ...svmChains]);
const specialChainChecks = Object.assign(Object.create(null), {
  cardano: addr => addr === 'ADA' ? 'coingecko:cardano' : null,
  near: addr => addr.endsWith('.near'),
  aeternity: addr => addr.startsWith('ct_'),
  tron: addr => addr.startsWith('T'),
  stacks: addr => addr.startsWith('SP'),
  tezos: addr => addr.startsWith('KT1'),
  terra2: addr => addr.startsWith('terra1'),
  aura: addr => addr.startsWith('aura'),
  massa: addr => addr.startsWith('AS1'),
  verus: addr => addr.startsWith('i'),
  algorand: addr => DIGITS_RE.test(addr),
});

function makeFastNormalize(chain) {
  if (chain === 'sei') {
    return addr => (addr && addr.startsWith('0x')) ? addr.toLowerCase() : addr
  }
  if (caseSensitiveChainsSet.has(chain)) {
    return addr => addr
  }
  return addr => addr.toLowerCase()
}

function transformInjectiveAddress() {
  return (addr) => {
    if (addr.startsWith('ibc:')) return addr
    if (addr.includes('ibc/')) {
      addr = 'ibc/' + addr.slice(addr.lastIndexOf('ibc/') + 4)
      return addr.replace(SLASH_RE, ':')
    }
    if (addr.includes('/')) addr = addr.replace(SLASH_RE, ':')
    if (addr.startsWith('peggy0x'))
      return `ethereum:${addr.slice(5)}`
    if (addr.startsWith('injective:') || addr.startsWith('ethereum:')) return addr
    return `injective:${addr}`
  }
}

function fixBalances(balances, mapping, { chain } = {}) {
  if (!mapping) return balances
  let hasMapping = false
  for (const k in mapping) {
    if (Object.hasOwn(mapping, k)) {
      hasMapping = true
      break
    }
  }
  if (!hasMapping) return balances

  const keys = Object.keys(balances)
  const fastNormalize = chain ? makeFastNormalize(chain) : normalizeAddress
  for (let i = 0; i < keys.length; i++) {
    const token = keys[i]
    let tokenKey = stripTokenHeader(token, chain)
    tokenKey = chain ? fastNormalize(tokenKey) : normalizeAddress(tokenKey, chain)
    const mapped = mapping[tokenKey]
    if (!mapped || !mapped.coingeckoId) continue
    const { coingeckoId, decimals } = mapped
    const currentBalance = balances[token]
    delete balances[token]
    sdk.util.sumSingleBalance(
      balances,
      coingeckoId,
      +BigNumber(currentBalance).shiftedBy(-1 * decimals)
    );
  }

  return balances;
}


const dummyFn = i => i

function getFixBalances(chain) {
  return fixBalancesMapping[chain] || dummyFn;
}

const fixBalancesMapping = Object.create(null);

for (const chain of Object.keys(fixBalancesTokens)) {
  if (!fixBalancesMapping[chain])
    fixBalancesMapping[chain] = b => fixBalances(b, fixBalancesTokens[chain], { chain })
}

const chainTransforms = Object.assign(Object.create(null), {
  injective: transformInjectiveAddress,
});

function transformChainAddress(
  mapping = {},
  chain,
  { skipUnmapped = false, chainName = "" } = {}
) {
  const isSolana = chain === 'solana'
  const isEthereum = chain === 'ethereum'

  return addr => {
    if (isSolana) {
      return mapping[addr] ? mapping[addr] : `${chain}:${addr}`
    }
    if (!addr.startsWith('0x')) return addr
    addr = addr.toLowerCase();
    const mapped = mapping[addr]
    if (!mapped && skipUnmapped) {
      sdk.log("Mapping for addr %s not found in chain %s, returning garbage address", addr, chain);
      return "0x1000000000000000000000000000000000000001";
    }
    if (isEthereum) return mapped ? mapped : addr
    return mapped || `${chain}:${addr}`;
  };
}


const chainTransformCache = Object.create(null)

function getChainTransform(chain) {
  if (!chainTransformCache[chain]) chainTransformCache[chain] = _getChainTransform(chain)
  return chainTransformCache[chain]
}

function _getChainTransform(chain) {
  if (chainTransforms[chain])
    return chainTransforms[chain]()

  if (transformTokens[chain])
    return transformChainAddress(transformTokens[chain], chain)

  const chainPrefix = chain + ':'
  const fastNormalize = makeFastNormalize(chain)
  if (directPrefixChains.has(chain)) {
    return addr => {
      if (addr.includes('ibc/')) {
        addr = 'ibc/' + addr.slice(addr.lastIndexOf('ibc/') + 4)
        return addr.replace(SLASH_RE, ':')
      }
      if (addr.startsWith('coingecko:') || addr.startsWith(chainPrefix) || addr.startsWith('ibc:')) return addr
      addr = fastNormalize(addr)
      if (addr.includes('/')) addr = addr.replace(SLASH_RE, ':')
      return chainPrefix + addr
    }
  }

  const specialCheck = specialChainChecks[chain]
  if (specialCheck) {
    const isDirectAddr = directAddrChains.has(chain)
    return addr => {
      if (addr.includes('ibc/')) {
        addr = 'ibc/' + addr.slice(addr.lastIndexOf('ibc/') + 4)
        return addr.replace(SLASH_RE, ':')
      }
      if (addr.startsWith('coingecko:') || addr.startsWith(chainPrefix) || addr.startsWith('ibc:')) return addr
      addr = fastNormalize(addr)
      if (addr.includes('/')) addr = addr.replace(SLASH_RE, ':')
      const special = specialCheck(addr)
      if (special === 'coingecko:cardano' || special || addr.startsWith('0x') || isDirectAddr)
        return typeof special === 'string' ? special : chainPrefix + addr
      return addr
    }
  }

  if (directAddrChains.has(chain)) {
    return addr => {
      if (addr.includes('ibc/')) {
        addr = 'ibc/' + addr.slice(addr.lastIndexOf('ibc/') + 4)
        return addr.replace(SLASH_RE, ':')
      }
      if (addr.startsWith('coingecko:') || addr.startsWith(chainPrefix) || addr.startsWith('ibc:')) return addr
      addr = fastNormalize(addr)
      if (addr.includes('/')) addr = addr.replace(SLASH_RE, ':')
      return chainPrefix + addr
    }
  }

  return addr => {
    if (addr.includes('ibc/')) {
      addr = 'ibc/' + addr.slice(addr.lastIndexOf('ibc/') + 4)
      return addr.replace(SLASH_RE, ':')
    }
    if (addr.startsWith('coingecko:') || addr.startsWith(chainPrefix) || addr.startsWith('ibc:')) return addr
    addr = fastNormalize(addr)
    if (addr.includes('/')) addr = addr.replace(SLASH_RE, ':')
    if (addr.startsWith('0x')) return chainPrefix + addr
    return addr
  }
}

function isCanonicalIntString(s) {
  let i = 0
  const len = s.length
  if (len === 0) return false
  let c = s.charCodeAt(i)
  if (c === 45) {
    if (len === 1) return false
    c = s.charCodeAt(++i)
  }
  if (c < 49 || c > 57) return false
  for (i++; i < len; i++) {
    c = s.charCodeAt(i)
    if (c < 48 || c > 57) return false
  }
  return true
}

function addNumericBalance(balances, token, bal) {
  if (bal === 0) return
  if (Number.isNaN(bal) || !token || token.charCodeAt(0) <= 32) {
    sdk.util.sumSingleBalance(balances, token, bal)
    return
  }
  const prev = balances[token]
  if (prev === undefined) {
    balances[token] = bal
    return
  }
  if (typeof prev === 'number') {
    const next = prev + bal
    if (!Number.isNaN(next)) {
      balances[token] = next
      return
    }
  }
  sdk.util.sumSingleBalance(balances, token, bal)
}

function transformBalances(chain, balances) {
  const transform = getChainTransform(chain)
  const fixBalances = getFixBalances(chain)
  const keys = Object.keys(balances)
  for (let i = 0; i < keys.length; i++) {
    const token = keys[i]
    const value = balances[token]
    const newToken = transform(token)
    if (typeof value === 'bigint') {
      if (value === 0n) {
        delete balances[token]
      } else if (newToken === token) {
        balances[token] = value.toString()
      } else if (!Object.hasOwn(balances, newToken)) {
        delete balances[token]
        balances[newToken] = value.toString()
      } else {
        delete balances[token]
        sdk.util.sumSingleBalance(balances, newToken, value)
      }
      continue
    }
    if (newToken === token) {
      if (value === null || value === undefined || Number.isNaN(+value)) {
        delete balances[token]
        sdk.util.sumSingleBalance(balances, newToken, value)
      } else if (+value === 0) {
        delete balances[token]
      } else if (typeof value === 'object') {
        delete balances[token]
        sdk.util.sumSingleBalance(balances, newToken, value)
      } else if (typeof value === 'string' && !isCanonicalIntString(value)) {
        delete balances[token]
        sdk.util.sumSingleBalance(balances, newToken, value)
      }
      continue
    }
    if (typeof value === 'number') {
      if (value !== 0 && !Number.isNaN(value) && !Object.hasOwn(balances, newToken)) {
        delete balances[token]
        balances[newToken] = value
        continue
      }
    } else if (typeof value === 'string' && isCanonicalIntString(value) && !Object.hasOwn(balances, newToken)) {
      delete balances[token]
      balances[newToken] = value
      continue
    }
    delete balances[token]
    sdk.util.sumSingleBalance(balances, newToken, value)
  }
  fixBalances(balances)
  return balances
}

function transformDexBalances({ api, chain, data, balances, restrictTokenRatio = 5, withMetadata = false, blacklistedTokens = [], coreTokens, skipUnknownTokens = false, }) {

  if (api) {
    balances = api.getBalances()
    chain = api.chain
  } else if (!balances) balances = {}

  const hasBlacklist = blacklistedTokens && (blacklistedTokens.length > 0 || blacklistedTokens.size > 0)
  let coreTokenSet
  if (!coreTokens) {
    coreTokenSet = new Set(getCoreAssets(chain))
    if (hasBlacklist) {
      for (const token of blacklistedTokens) coreTokenSet.delete(token)
    }
  } else if (hasBlacklist) {
    coreTokenSet = new Set(coreTokens)
    for (const token of blacklistedTokens) coreTokenSet.delete(token)
  } else {
    coreTokenSet = coreTokens instanceof Set ? coreTokens : new Set(coreTokens)
  }

  const prices = {}
  const fastNormalize = makeFastNormalize(chain)
  for (let idx = 0; idx < data.length; idx++) {
    const item = data[idx]
    const token0 = item.token0 = fastNormalize(item.token0)
    const token1 = item.token1 = fastNormalize(item.token1)
    const token0Bal = item.token0Bal = +item.token0Bal
    const token1Bal = item.token1Bal = +item.token1Bal

    let isCoreToken0 = coreTokenSet.has(token0)
    let isCoreToken1 = coreTokenSet.has(token1)

    if (isCoreToken0 !== isCoreToken1) {
      if (isCoreToken0) setPrice(token1, token1Bal, token0, token0Bal)
      else setPrice(token0, token0Bal, token1, token1Bal)
    }

    const ibc0 = token0.indexOf('ibc/')
    if (ibc0 !== -1) {
      const stripped = ibc0 === 0 ? token0.slice(4) : token0.slice(0, ibc0) + token0.slice(ibc0 + 4)
      isCoreToken0 = coreTokenSet.has(stripped)
    }
    const ibc1 = token1.indexOf('ibc/')
    if (ibc1 !== -1) {
      const stripped = ibc1 === 0 ? token1.slice(4) : token1.slice(0, ibc1) + token1.slice(ibc1 + 4)
      isCoreToken1 = coreTokenSet.has(stripped)
    }

    if (skipUnknownTokens && !isCoreToken0 && !isCoreToken1) continue

    if ((isCoreToken0 && isCoreToken1) || (!isCoreToken0 && !isCoreToken1)) {
      addNumericBalance(balances, token0, token0Bal)
      addNumericBalance(balances, token1, token1Bal)
    } else if (isCoreToken0) {
      addNumericBalance(balances, token0, token0Bal * 2)
    } else {
      addNumericBalance(balances, token1, token1Bal * 2)
    }
  }

  updateBalances(balances)

  if (hasBlacklist) {
    for (const token of blacklistedTokens) delete balances[token]
  }

  if (!withMetadata)
    return transformBalances(chain, balances)
  return {
    prices,
    updateBalances,
    balances: transformBalances(chain, balances),
  }

  function updateBalances(balances) {
    let converted = null
    for (const token in balances) {
      if (!Object.hasOwn(balances, token)) continue
      if (converted !== null && converted.has(token)) continue
      const bal = +balances[token] // this is safer as token balance might change while looping when two entries for same token exist
      const tokenKey = fastNormalize(token)
      const priceObj = prices[tokenKey]
      if (!priceObj) continue
      const { coreToken, price } = priceObj
      const hadTarget = Object.hasOwn(balances, tokenKey)
      delete balances[token]
      if (!hadTarget) {
        if (converted === null) converted = new Set()
        converted.add(tokenKey)
      }
      if (bal > priceObj.convertableTokenAmount) {
        const unconverted = bal - priceObj.convertableTokenAmount
        const convertible = priceObj.convertableTokenAmount
        priceObj.convertableTokenAmount = 0
        addNumericBalance(balances, tokenKey, unconverted)
        addNumericBalance(balances, coreToken, convertible * price)
        continue
      }

      priceObj.convertableTokenAmount -= bal
      addNumericBalance(balances, coreToken, bal * price)
    }
  }

  function setPrice(token, tokenBal, coreToken, coreTokenBal) {
    if (tokenBal === 0 || coreTokenBal === 0) return
    const existing = prices[token]
    if (!existing) {
      prices[token] = {
        coreToken,
        coreTokenBal,
        tokensInCorePool: tokenBal,
        convertableTokenAmount: tokenBal * restrictTokenRatio,
        price: coreTokenBal / tokenBal
      }
      return
    }

    existing.convertableTokenAmount += tokenBal * restrictTokenRatio
    if (tokenBal > existing.tokensInCorePool) { // i.e current pool has more liquidity
      existing.tokensInCorePool = tokenBal
      existing.coreToken = coreToken
      existing.coreTokenBal = coreTokenBal
      existing.price = coreTokenBal / tokenBal
    }
  }
}

module.exports = {
  getChainTransform,
  getFixBalances,
  stripTokenHeader,
  transformBalances,
  transformDexBalances,
};
