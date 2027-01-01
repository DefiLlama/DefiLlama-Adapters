const { ibcChains, getUniqueAddresses } = require('./tokenMapping')
const { get, } = require('./http')
const { sumTokens2: sumTokensEVM, nullAddress, } = require('./unwrapLPs')
const { svmChains, svmChainsSet, } = require('./svmChainConfig')
const sdk = require('@defillama/sdk')
const avaxX = require('./chain/avaxX')

const { xrpl } = sdk.chains

const helpers = {
  "eos": require("./chain/eos"),
  "ton": require("./chain/ton"),
  "ergo": require("./chain/ergo"),
  "elrond": require("./chain/elrond"),
  "cardano": require("./chain/cardano"),
  "algorand": require("./chain/algorand"),
  "cosmos": require("./chain/cosmos"),
  "solana": require("./solana"),
  "aptos": require("./chain/aptos"),
  "sui": require("./chain/sui"),
  "tezos": require("./chain/tezos"),
  "zilliqa": require("./chain/zilliqa"),
  "near": require("./chain/near"),
  "bitcoin": require("./chain/bitcoin"),
  "litecoin": require("./chain/litecoin"),
  "bitcoincash": require("./chain/bitcoincash"),
  "dash": require("./chain/dash"),
  "kaspa": require("./chain/kaspa"),
  "kadena": require("./chain/kadena"),
  "bsv": require("./chain/bsv"),
  "arweave": require("./chain/arweave"),
  "pi": require("./chain/pi"),
  "polkadot": require("./chain/polkadot"),
  "kusama": require("./chain/kusama"),
  "filecoin": require("./chain/filecoin"),
  "neo3": require("./chain/neo3"),
  "ontology": require("./chain/ontology"),
  "proton": require("./chain/proton"),
  "massa": require("./chain/massa"),
  "acala": require("./chain/acala"),
  "bifrost": require("./chain/bifrost"),
  "aelf": require("./chain/aelf"),
  "aeternity": require("./chain/aeternity"),
  "alephium": require("./chain/alephium"),
  "hedera": require("./chain/hbar"),
  "stacks": require("./chain/stacks"),
  "starknet": require("./chain/starknet"),
  "brc20": require("./chain/brc20"),
  "doge": require("./chain/doge"),
  "firo": require("./chain/firo"),
  "handshake": require("./chain/handshake"),
  "zcash": require("./chain/zcash"),
  "bittensor": require("./chain/bittensor"),
  "fuel": require("./chain/fuel"),
  "radixdlt": require("./chain/radixdlt"),
  "stellar": require("./chain/stellar"),
  "aleo": require("./chain/aleo"),
  "qubic": require("./chain/qubic"),
  "saseul": require("./chain/saseul"),
  "constellation": require("./chain/constellation"),
  "supra": require("./chain/supra"),
  "icp": require("./chain/icp"),
  "canton": require("./chain/canton"),
  "conflux": require("./chain/conflux"),
  "nervos": require("./chain/nervos"),
  "iota": require("./chain/iota"),
  "mina": require("./chain/mina"),
  "decred": require("./chain/decred"),
  "casper": require("./chain/casper"),
  "flux": require("./chain/flux"),
}

svmChains.forEach(chain => {
  helpers[chain] = helpers.solana
})


// some chains support both evm & non-evm, this is to handle if address provided is not evm
const altEVMHelper = {
  "astar": require("./chain/astar"),
  "evmos": helpers.cosmos,
  "oasis": require("./chain/oasis"), // oasis1... consensus accounts; 0x owners stay on the Emerald EVM path
}

const geckoMapping = {
  bep2: 'binancecoin',
  ripple: 'ripple',
}

const specialChains = Object.keys(geckoMapping)

async function getBalance(chain, account, ledgerIndex) {
  switch (chain) {
    case 'ripple': return getRippleBalance(account, ledgerIndex)
    case 'bep2':
      // info: https://docs.bnbchain.org/api-swagger/index.html
      const balObject = (await get(`https://dex.binance.org/api/v1/account/${account}`)).balances.find(i => i.symbol === 'BNB')
      return +(balObject?.free ?? 0)
    default: throw new Error('Unsupported chain')
  }
}

function sumTokensExport(options) {
  return async (api) => sumTokens(
    { ...api, api, ...options }
  )
}

async function sumTokens(options) {
  let { chain, owner, owners = [], tokens = [], tokensAndOwners = [], blacklistedTokens = [], balances = {}, token, api } = options
  if (api && !specialChains.includes(chain)) {
    chain = api.chain
  }
  if (chain === 'bsc' && (owners[0] ?? '').startsWith('bnb')) chain = 'bep2'

  if (token) tokens = [token]
  if (owner) owners = [owner]
  if (chain === 'avax') owners = await addAvaxXChainBalances(options, owners)
  const evmAddressExceptions = new Set(['tron', 'xdc'])
  const nonEvmOwnerFound = !evmAddressExceptions.has(chain) && owners.some(o => !o.startsWith('0x'))
  const isAltEvm = altEVMHelper[chain] && nonEvmOwnerFound

  if (!ibcChains.includes(chain) && !helpers[chain] && !specialChains.includes(chain) && !isAltEvm) {
    if (nonEvmOwnerFound) throw new Error('chain handler missing: ' + chain)
    if (chain === 'xdc') {
      // exchanges and XDC explorers print addresses as "xdc" + 40 hex chars; the RPC only accepts the 0x form
      const toEvm = (address) => typeof address === 'string' && /^xdc[0-9a-fA-F]{40}$/.test(address) ? '0x' + address.slice(3) : address
      options = {
        ...options,
        owners: owners.map(toEvm),
        tokens: tokens.map(toEvm),
        tokensAndOwners: tokensAndOwners.map(pair => pair.map(toEvm)),
      }
      delete options.owner
      delete options.token
    }
    return sumTokensEVM(options)
  }


  if (!isAltEvm)
    owners = getUniqueAddresses(owners, chain)
  else
    owners = [...new Set(owners)] // retain case sensitivity

  blacklistedTokens = getUniqueAddresses(blacklistedTokens, chain)
  if (!['eos'].includes(chain))
    tokens = getUniqueAddresses(tokens, chain).filter(t => !blacklistedTokens.includes(t))

  if (!tokensAndOwners.length) {
    if (!owners.length && owner)
      owners = [owner]

    tokensAndOwners = tokens.map(t => owners.map(o => ([t, o]))).flat()
  }

  options.tokensAndOwners = getUniqueToA(tokensAndOwners, chain)
  options.owners = owners
  options.tokens = tokens
  options.blacklistedTokens = blacklistedTokens
  let helper = helpers[chain] || altEVMHelper[chain]

  if (ibcChains.includes(chain) && nonEvmOwnerFound) helper = helpers.cosmos

  if (helper) {

    if (svmChainsSet.has(chain)) {
      return helper.sumTokens2(options)
    }

    switch (chain) {
      case 'cardano': return helper.sumTokens2(options);
      case 'eos': return helper.get_account_tvl(owners, tokens, 'eos')
      case 'tezos': options.includeTezos = true; break;
    }

    const balances = await helper.sumTokens(options)

    if (chain === 'bitcoin' && options.includeBRC20) {
      options.balances = balances
      return helpers.brc20.sumTokens(options)
    }
    return balances

  } else if (!specialChains.includes(chain)) {
    if (ibcChains.includes(chain)) return sumTokensEVM(options)
    throw new Error('chain handler missing!!!')
  }

  const geckoId = geckoMapping[chain]
  if (api) balances = api.getBalances() // write native + token balances into the same object
  let rippleLedgerIndex = 'validated'
  const timestamp = api?.timestamp
  if (chain === 'ripple' && owners.length && typeof timestamp === 'number' && timestamp < Math.floor(Date.now() / 1000) - 30 * 60)
    rippleLedgerIndex = (await xrpl.getLedgerAtTimestamp({ timestamp })).number
  const balanceArray = await Promise.all(owners.map(i => getBalance(chain, i, rippleLedgerIndex)))
  sdk.util.sumSingleBalance(balances, geckoId, balanceArray.reduce((a, i) => a + +i, 0))
  // issued currencies (trustlines) - counted only when a whitelist is passed
  const rippleTokens = chain === 'ripple' ? tokens.filter(t => t !== nullAddress) : []
  if (api && rippleTokens.length)
    for (const owner of owners)
      await addRippleTokenBalance({ account: owner, api, whitelistedTokens: rippleTokens, ledgerIndex: rippleLedgerIndex })
  return balances

  function getUniqueToA(toa, chain) {
    toa = toa.map(i => i.join('¤'))
    return getUniqueAddresses(toa, chain).map(i => i.split('¤'))
  }
}

// Avalanche X-Chain (AVM) owners (X-avax1...) are invisible to the C-Chain evm path: count their native AVAX
// straight into api.balances and hand only the remaining 0x owners back to the evm flow
const isAvaxXChainAddress = (address) => /^(X-)?avax1[a-z0-9]{38}$/i.test(address)

async function addAvaxXChainBalances(options, owners) {
  const xOwners = owners.filter(isAvaxXChainAddress)
  if (!xOwners.length) return owners
  const { api } = options
  if (!api) throw new Error('avax X-Chain owners require an api object')
  await avaxX.sumTokens({ api, owners: xOwners.map(i => i.startsWith('X-') ? i : 'X-' + i) })
  owners = owners.filter(i => !isAvaxXChainAddress(i))
  options.owners = owners
  delete options.owner
  if (options.tokensAndOwners?.length)
    options.tokensAndOwners = options.tokensAndOwners.filter(([, o]) => !isAvaxXChainAddress(o))
  return owners
}

// XRP balance in whole XRP (0 for unfunded accounts); the sdk rotates public XRPL nodes and retries
// "tooBusy" / "slowDown" / 429 answers (XRPL_RPC overrides the node list)
async function getRippleBalance(account, ledgerIndex = 'validated') {
  const drops = await xrpl.getXrpBalance({ account, ledgerIndex })
  return Number(drops) / 1e6
}

async function addRippleTokenBalance({ account, api, whitelistedTokens, ledgerIndex = 'validated' }) {

  if (Array.isArray(whitelistedTokens) && whitelistedTokens.length)
    whitelistedTokens = new Set(whitelistedTokens.map(i => i.toLowerCase()))
  const lines = await xrpl.getAccountLines({ account, ledgerIndex }) // [] for unfunded accounts

  // Add token balances
  lines.forEach(line => {
    const tokenKey = `${line.currency}.${line.account}`
    if (whitelistedTokens && !whitelistedTokens.has(tokenKey.toLowerCase())) return;
    // account_lines amounts are human-readable; scale tokens whose coins-server entry expects raw units
    const decimals = rippleTokenDecimals[tokenKey.toLowerCase()] ?? 0
    api.add(tokenKey, parseFloat(line.balance) * 10 ** decimals)
  })

  return api.getBalances()
}

// coins-server decimals for issued currencies that aren't stored as 0
const rippleTokenDecimals = {
  '524c555344000000000000000000000000000000.rmxckbedwqr76quhesumdegf4b9xj8m5de': 6, // RLUSD
}

module.exports = {
  nullAddress,
  sumTokensExport,
  sumTokens,
  addRippleTokenBalance,
}
