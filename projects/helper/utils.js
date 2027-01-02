const ADDRESSES = require('./coreAssets.json')
const axios = require("axios");
const sdk = require('@defillama/sdk')
const http = require('./http')
const { getEnv } = require('./env')
const erc20 = require('./abis/erc20.json');
const { beacon } = require('./chain/rpcProxy');

async function fetchURL(url) {
  return axios.get(url, { timeout: http.DEFAULT_TIMEOUT })
}

async function postURL(url, data) {
  return axios.post(url, data, { timeout: http.DEFAULT_TIMEOUT })
}

function createIncrementArray(length) {
  if (length <= 0) return []
  const arr = new Array(length)
  for (let i = 0; i < length; i++)
    arr[i] = i

  return arr
}

function getParamCalls(length) {
  if (length <= 0) return []
  const arr = new Array(length)
  for (let i = 0; i < length; i++)
    arr[i] = { params: i }

  return arr
}

const LP_SYMBOLS = ['SLP', 'spLP', 'JLP', 'OLP', 'SCLP', 'DLP', 'MLP', 'MSLP', 'ULP', 'TLP', 'HMDX', 'YLP', 'SCNRLP', 'PGL', 'GREEN-V2', 'PNDA-V2', 'vTAROT', 'vEvolve', 'TETHYSLP', 'BAO-V2', 'DINO-V2', 'DFYNLP', 'LavaSwap', 'RLP', 'ZDEXLP', 'lawSWAPLP', 'ELP', 'ICELP', 'LFG_LP', 'KoffeeMug']
const LP_SYMBOLS_SET = new Set(LP_SYMBOLS)
const LP_WORD_RE = /(?:^|\W)LP(?:$|\W)/
const blacklisted_LPS = new Set([
  '0xb3dc4accfe37bd8b3c2744e9e687d252c9661bc7',
  '0xf146190e4d3a2b9abe8e16636118805c628b94fe',
  '0xCC8Fa225D80b9c7D42F96e9570156c65D6cAAa25',
  '0xaee4164c1ee46ed0bbc34790f1a3d1fc87796668',
  '0x93669cfce302c9971169f8106c850181a217b72b',
  '0x253f67aacaf0213a750e3b1704e94ff9accee10b',
  '0x524cab2ec69124574082676e6f654a18df49a048',
  '0x98b540fa89690969D111D045afCa575C91519B1A',
].map(i => i.toLowerCase()))

const BSC_FALSE_SYMBOLS = new Set(['OLP', 'DLP', 'MLP', 'LP', 'Stable-LP', 'fCake-LP', 'fMDEX LP'])
const BSC_TRUE_SYMBOLS = new Set(['WLP', 'FstLP', 'BLP', 'DsgLP'])
const AVAX_TRUE_SYMBOLS = new Set(['ELP', 'EPT', 'CRL', 'YSL', 'BGL', 'PLP'])
const POLYGON_TRUE_SYMBOLS = new Set(['MbtLP', 'GLP', 'WLP', 'FLP'])
const FANTOM_TRUE_SYMBOLS = new Set(['HLP', 'WLP', 'NLT'])
const BASE_TRUE_SYMBOLS = new Set(['RCKT-V2', 'RUBI-AMM'])
const ARBITRUM_TRUE_SYMBOLS = new Set(['DXS', 'ZLP'])
const BLACKLISTED_LP_FIRST_NIBBLES = new Set(['2', '5', '9', 'a', 'b', 'c', 'f'])

function isBlacklistedLPToken(token) {
  if (!token || token.length !== 42) return false
  if (token.charCodeAt(0) !== 48) return false
  const c1 = token.charCodeAt(1)
  if (c1 !== 120 && c1 !== 88) return false
  const c2 = token.charCodeAt(2)
  const nibble = (c2 >= 65 && c2 <= 90) ? String.fromCharCode(c2 + 32) : token[2]
  if (!BLACKLISTED_LP_FIRST_NIBBLES.has(nibble)) return false
  return blacklisted_LPS.has(token.toLowerCase())
}

function isICHIVaultToken(symbol, token, chain) {
  if (symbol === 'ICHI_Vault_LP') return true
  if (symbol.startsWith('IV-')) return true
  return false
}

function isLP(symbol, token, chain) {
  // sdk.log(symbol, chain, token)
  if (!symbol) return false
  if (symbol.includes('HOP-LP-') || isBlacklistedLPToken(token)) return false

  switch (chain) {
    case 'ethereum':
      if (symbol === 'SSLP') return true
      if (symbol === 'SUDO-LP' || symbol.endsWith('LP-f')) return false
      break
    case 'bsc':
      if (BSC_FALSE_SYMBOLS.has(symbol)) return false
      if (BSC_TRUE_SYMBOLS.has(symbol)) return true
      if (symbol.includes('-APE-LP-S')) return false
      break
    case 'arbitrum':
      if (ARBITRUM_TRUE_SYMBOLS.has(symbol) || symbol.startsWith('crAMM-') || symbol.startsWith('vrAMM-')) return true // ramses LP
      if (symbol.startsWith('DLP') || symbol.startsWith('LP-')) return false // DODO or Wombat
      break
    case 'polygon':
      if (POLYGON_TRUE_SYMBOLS.has(symbol)) return true
      if (symbol === 'DLP') return false
      break
    case 'optimism':
      if (symbol.includes('-ZS')) return true
      break
    case 'base':
      if (BASE_TRUE_SYMBOLS.has(symbol) || symbol.startsWith('v-') || symbol.startsWith('s-')) return true // Equalizer LP
      break
    case 'avax':
      if (AVAX_TRUE_SYMBOLS.has(symbol)) return true
      break
    case 'fantom':
      if (FANTOM_TRUE_SYMBOLS.has(symbol)) return true
      break
    case 'mantle':
      if (symbol === 'MoeLP') return true
      break
    case 'era':
      if (symbol.endsWith('ZFLP')) return true // for syncswap
      break
    case 'scroll':
      if (symbol.endsWith('cSLP') || symbol.endsWith('sSLP')) return true // syncswap LP
      break
    default: {
      let matched = false
      if (chain === 'sonic') matched = symbol.startsWith('v-') || symbol.startsWith('s-') || symbol.endsWith(' spLP') // Equalizer LP
      else if (chain === 'pulse') matched = symbol === 'PLP' || symbol === 'PLT'
      else if (chain === 'oasis') matched = symbol === 'LPT' || symbol === 'GLP'
      else if (chain === 'klaytn' || chain === 'astar') matched = symbol === 'NLP'
      else if (chain === 'harmony') matched = symbol === 'HLP'
      else if (chain === 'core') matched = symbol === 'GLP'
      else if (chain === 'flare') matched = symbol.endsWith('_LP') // for enosys dex
      else if (chain === 'metis') matched = symbol === 'NLP' || symbol === 'ALP' // Netswap/Agora LP Token
      else if (chain === 'kardia') matched = symbol === 'KLP' || symbol === 'KDXLP'
      else if (chain === 'songbird') matched = symbol === 'FLRX' || symbol === 'OLP'
      else if (chain === 'shibarium') matched = symbol === 'SSLP' || symbol === 'ChewyLP'
      else if (chain === 'nova') matched = symbol === 'NLT'
      else if (chain === 'btn') matched = symbol.endsWith('XLT') // xenwave LP
      else if (chain === 'etica') matched = symbol === 'ETICA-V2' // EticaSwap LP
      else if (chain === 'ethereumclassic') matched = symbol === 'ETCMC-V2'
      else if (chain === 'moonriver') matched = symbol === 'HBLP'
      else if (chain === 'ethpow') matched = symbol === 'LFG_LP'
      else if (chain === 'aurora') matched = symbol === 'wLP'
      else if (chain === 'iotex') matched = symbol === 'MIMO-LP'
      else if (chain === 'wan') matched = symbol === 'WSLP'
      else if (chain === 'telos') matched = symbol === 'zLP'
      else if (chain === 'fuse') matched = symbol === 'VLP'
      else if (chain === 'dogechain') matched = symbol === 'DST-V2'
      else if (chain === 'functionx') matched = symbol === 'FX-V2'
      else if (chain === 'blast') matched = symbol === 'RING-V2'
      else if (chain === 'fraxtal') matched = symbol === 'FS-V2'
      else if (chain === 'omax') matched = symbol === 'OSWAP-V2'
      else if (chain === 'xdc') matched = symbol === 'XSP2' // xspswap LP
      if (matched) return true
    }
  }

  if (symbol.startsWith('ZLK-LP') || symbol.includes('DMM-LP') || (chain === 'avax' && symbol === 'DLP') || symbol === 'fChe-LP') {
    sdk.log('Blackisting this LP because of unsupported abi', token, symbol)
    return false
  }

  return LP_SYMBOLS_SET.has(symbol) ||
    symbol.includes('UNI-V2') ||
    symbol.includes('vAMM') ||
    symbol.includes('sAMM') ||
    (symbol.includes('LP') && LP_WORD_RE.test(symbol))
}

function mergeExports(...exportsArray) {
  const exports = {}

  for (let i = 0; i < exportsArray.length; i++) {
    const entry = exportsArray[i]
    if (!entry) continue
    if (Array.isArray(entry)) {
      for (let j = 0; j < entry.length; j++) mergeOne(entry[j])
    } else {
      mergeOne(entry)
    }
  }

  for (const chain in exports) {
    if (!Object.hasOwn(exports, chain)) continue
    const obj = exports[chain]
    if (obj === null || typeof obj !== 'object') continue
    for (const key in obj) {
      if (!Object.hasOwn(obj, key)) continue
      const fns = obj[key]
      obj[key] = fns.length > 1 ? sdk.util.sumChainTvls(fns) : fns[0]
    }
  }

  return exports

  function mergeOne(exportObj) {
    if (!exportObj || typeof exportObj !== 'object') return
    for (const key in exportObj) {
      if (!Object.hasOwn(exportObj, key)) continue
      const val = exportObj[key]
      if (val === null || typeof val !== 'object') {
        exports[key] = val
        continue
      }
      for (const key1 in val) {
        if (!Object.hasOwn(val, key1)) continue
        addToExports(key, key1, val[key1])
      }
    }
  }

  function addToExports(chain, key, fn) {
    let chainObj = exports[chain]
    if (!chainObj || typeof chainObj !== 'object') {
      chainObj = {}
      exports[chain] = chainObj
    }
    if (!chainObj[key]) chainObj[key] = [fn]
    else chainObj[key].push(fn)
  }
}

async function getBalance(chain, account) {
  switch (chain) {
    case 'bitcoin':
      return (await http.get(`https://chain.api.btc.com/v3/address/${account}`)).data.balance / 1e8
    case 'bep2':
      const balObject = (await http.get(`https://api-binance-mainnet.cosmostation.io/v1/account/${account}`)).balances.find(i => i.symbol === 'BNB')
      return +(balObject || { free: 0 }).free
    default: throw new Error('Unsupported chain')
  }
}

function getUniqueAddresses(addresses, isCaseSensitive = false) {
  const set = new Set()
  for (let i = 0; i < addresses.length; i++) {
    const addr = addresses[i]
    set.add(isCaseSensitive ? addr : addr.toLowerCase())
  }
  return [...set]
}

const DEBUG_MODE = () => getEnv('LLAMA_DEBUG_MODE')
const log = sdk.log
const DEBUG_BLACKLISTED_CHAINS = new Set(['starknet', 'solana', 'sui', 'aptos', 'fuel', 'move'])
const SPAM_DOMAIN_RE = /\.(com|net|org|xyz|site|io)/
const SPAM_WORD_RE = /claim|access|airdrop/

function sliceIntoChunks(arr, chunkSize = 100) {
  const len = arr.length
  if (len <= 0) return []
  const res = new Array(Math.ceil(len / chunkSize))
  let idx = 0
  for (let i = 0; i < len; i += chunkSize) {
    res[idx++] = arr.slice(i, i + chunkSize)
  }
  return res
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}


function stripTokenHeader(token) {
  const idx = token.indexOf(':')
  if (idx === -1) return token.toLowerCase()
  const nextIdx = token.indexOf(':', idx + 1)
  return nextIdx === -1
    ? token.slice(idx + 1).toLowerCase()
    : token.slice(idx + 1, nextIdx).toLowerCase()
}

async function diplayUnknownTable({ tvlResults = {}, tvlBalances = {}, storedKey = 'ethereum', tableLabel = 'Unrecognized tokens' }) {
  if (!DEBUG_MODE()) return;
  const balances = {}
  storedKey = storedKey.split('-')[0]
  Object.entries(tvlResults.tokenBalances).forEach(([label, balance]) => {
    if (!label.startsWith('UNKNOWN')) return;
    const token = label?.split('(')[1]?.replace(')', '')
    balances[token] = tvlBalances[token]
    if (balances[token] === '0') delete balances[token]
  })

  try {
    await debugBalances({ balances, chain: storedKey, log, tableLabel, withETH: false, })
  } catch (e) {
    // sdk.log(e)
    log('failed to fetch prices for', balances)
  }
}

const nullAddress = ADDRESSES.null
async function getSymbols(chain, tokens) {
  const calls = []
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    const idx = token.indexOf('0x')
    if (idx === -1) continue
    const addr = idx === 0 ? token : token.slice(idx)
    if (addr !== nullAddress) calls.push({ target: addr })
  }
  const { output: symbols } = await sdk.api.abi.multiCall({
    abi: 'erc20:symbol',
    calls,
    chain,
  })

  const response = {}
  for (let i = 0; i < symbols.length; i++) {
    response[symbols[i].input.target] = symbols[i].output
  }
  return response
}

async function getDecimals(chain, tokens) {
  const calls = []
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    const idx = token.indexOf('0x')
    if (idx === -1) continue
    const addr = idx === 0 ? token : token.slice(idx)
    calls.push({ target: addr })
  }
  const { output: decimals } = await sdk.api.abi.multiCall({
    abi: 'erc20:decimals',
    calls,
    chain,
  })

  const response = {}
  for (let i = 0; i < decimals.length; i++) {
    response[decimals[i].input.target] = decimals[i].output
  }
  return response
}

async function debugBalances({ balances = {}, chain, log = false, tableLabel = '', withETH = true }) {
  if (!DEBUG_MODE() && !log) return;
  let hasEntries = false
  for (const k in balances) {
    if (Object.hasOwn(balances, k)) {
      hasEntries = true
      break
    }
  }
  if (!hasEntries) return;

  const labelMapping = Object.create(null)
  const tokens = []
  const ethTokens = []
  const isTron = chain === 'tron'
  const isBlacklistedChain = !isTron && DEBUG_BLACKLISTED_CHAINS.has(chain)
  if (!isBlacklistedChain) {
    for (const label in balances) {
      if (!Object.hasOwn(balances, label)) continue
      if (isTron) {
        const token = label.slice(5)
        tokens.push(token)
        labelMapping[label] = token
        continue
      }
      const token = stripTokenHeader(label)
      if (!token.startsWith('0x')) continue
      if (!label.startsWith(chain))
        ethTokens.push(token)
      else
        tokens.push(token)
      labelMapping[label] = token
    }
  }

  if (tokens.length > 400) {
    sdk.log('too many unknowns')
    return;
  }

  const api = new sdk.ChainApi({ chain })

  const [symbols, decimals, rawName] = await Promise.all([
    api.multiCall({ abi: 'erc20:symbol', calls: tokens, permitFailure: true, }),
    api.multiCall({ abi: 'erc20:decimals', calls: tokens, permitFailure: true, }),
    api.multiCall({ abi: erc20.name, calls: tokens, permitFailure: true, }),
  ])
  const name = new Array(rawName.length)
  for (let i = 0; i < rawName.length; i++) {
    const item = rawName[i]
    name[i] = item && item.length > 50 ? item.slice(0, 50) + '...' : item
  }

  const symbolMapping = Object.create(null)
  for (let i = 0; i < symbols.length; i++) symbolMapping[tokens[i]] = symbols[i]
  const decimalsMapping = Object.create(null)
  for (let i = 0; i < decimals.length; i++) decimalsMapping[tokens[i]] = decimals[i]
  const nameMapping = Object.create(null)
  for (let i = 0; i < name.length; i++) nameMapping[tokens[i]] = name[i]

  if (withETH) {
    const ethApi = new sdk.ChainApi()
    const [symbolsETH, nameETH] = await Promise.all([
      ethApi.multiCall({ abi: 'erc20:symbol', calls: ethTokens, permitFailure: true, }),
      ethApi.multiCall({ abi: erc20.name, calls: ethTokens, permitFailure: true, }),
    ])
    for (let i = 0; i < symbolsETH.length; i++) symbolMapping[ethTokens[i]] = symbolsETH[i]
    for (let i = 0; i < nameETH.length; i++) nameMapping[ethTokens[i]] = nameETH[i]
  }

  const filtered = []
  for (const label in balances) {
    if (!Object.hasOwn(balances, label)) continue
    const token = labelMapping[label]
    const name = token && nameMapping[token] || '-'
    const symbol = token && symbolMapping[token] || '-'
    const decimal = token && decimalsMapping[token]
    const lowerSym = symbol?.toLowerCase() ?? ''
    if (SPAM_DOMAIN_RE.test(lowerSym) || SPAM_WORD_RE.test(lowerSym)) continue
    const balance = decimal ? (balances[label] / (10 ** decimal)).toFixed(0) : balances[label]
    filtered.push({ name, symbol, balance, label, decimals: decimal })
  }

  sdk.log('Balance table for [%s] %s', chain, tableLabel)
  if (filtered.length > 300) {
    sdk.log('Too many unknowns to display #' + filtered.length, 'displaying first 100')
    filtered.length = 100
  }
  if (filtered.length)
    console.table(filtered)
}

function once(func) {
  let previousResponse
  let called = false
  function wrapped(...args) {
    if (called) return previousResponse
    called = true
    previousResponse = func(...args)
    return previousResponse
  }
  return wrapped
}

function getStakedEthTVL({ withdrawalAddress, withdrawalAddresses }) {
  return async (api) => {

    if (!withdrawalAddress && !withdrawalAddresses?.length)
      throw new Error('Please provide withdrawalAddress or withdrawalAddresses')

    const addresses = [...new Set((withdrawalAddresses ?? [withdrawalAddress]).map(i => i.toLowerCase()))]
    api.addGasToken(await beacon.balance(addresses))
    return api.getBalances()
  };
}

function permitChainFailures(exports, chains) {
  Object.keys(exports).forEach(chain => {
    if (!chains.includes(chain)) return;
    const chainObj = exports[chain]
    Object.keys(chainObj).forEach(key => {
      const fn = chainObj[key]
      chainObj[key] = async (api, ...params) => {
        try {
          return await fn(api, ...params)
        } catch (e) {
          sdk.log(`Permitting failure for ${chain} ${key}: ${e.message}`)
          return {}
        }
      }
    })
  })
}

function getCustomScriptTvl(chain, project) {
  return async () => {
    const cachedLog = await sdk.elastic.search({
      index: 'custom-scripts*',
      body: {
        query: {
          bool: {
            must: [
              { match: { project } },
              { match: { chain} },
              { match: { 'metadata.type': 'tvl', } },
              {
                range: {
                  timestamp: {
                    // last 24 hours; log timestamps are epoch milliseconds (sdk.elastic.writeLog default).
                    // comparing against a seconds threshold accepted any log, however old - metadao served April balances for months
                    gte: Date.now() - 24 * 60 * 60 * 1000,
                  },
                },
              },
            ],
          },
        },
        sort: [{ timestamp: { order: 'desc' } }],
        size: 1,
      },
    })

    if (cachedLog?.hits?.hits?.length > 0) {
      const { balances, timestamp } = cachedLog.hits.hits[0]._source
      // belt and braces: a script that stamps seconds would slip past the range filter above
      if (timestamp < Date.now() - 24 * 60 * 60 * 1000)
        throw new Error(`Latest custom script log for ${project}/${chain} is stale (timestamp ${timestamp})`)
      return balances
    }
    throw new Error("No recent cached TVL found, run the custom script to populate the cache")
  }
}

function customScriptTvlExports(config) {
  const exports = {
    timetravel: false,
  }
  Object.entries(config).forEach(([chain, projectName]) => {
    exports[chain] = {
      tvl: getCustomScriptTvl(chain, projectName)
    }
  })
  return exports
}

module.exports = {
  log,
  createIncrementArray,
  fetchURL,
  postURL,
  isLP,
  mergeExports,
  getBalance,
  getUniqueAddresses,
  sliceIntoChunks,
  sleep,
  debugBalances,
  stripTokenHeader,
  diplayUnknownTable,
  getSymbols,
  getDecimals,
  getParamCalls,
  once,
  isICHIVaultToken,
  getStakedEthTVL,
  permitChainFailures,
  getCustomScriptTvl,
  customScriptTvlExports,
}
