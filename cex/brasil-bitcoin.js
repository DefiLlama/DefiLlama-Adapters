// Brasil Bitcoin (brasilbitcoin.com.br)
// Owners come from the latest edition of the public proof of reserves address list:
//   editions:  https://brasilbitcoin.com.br/dashboard-api/proof-of-reserves/reports
//   addresses: https://brasilbitcoin.com.br/dashboard-api/proof-of-reserves/reports/<id>/addresses (CSV)
// Custodian rows (type third_party) are off-chain and skipped. On networks with many deposit addresses,
// addresses below MIN_BALANCE at the snapshot are skipped. STATIC_OWNERS (the wallets this filter selects
// from the first edition) are always merged in, so the adapter keeps working if the list cannot be fetched.

const sdk = require('@defillama/sdk')
const { get } = require('../projects/helper/http')
const { getConfig } = require('../projects/helper/cache')
const { brasilBitcoin } = require('../projects/helper/bitcoin-book/index.js')
const { address: tonAddress } = require('../projects/helper/utils/ton')

const REPORTS = 'https://brasilbitcoin.com.br/dashboard-api/proof-of-reserves/reports'

// network column of the CSV -> chain slug
const CHAIN_MAP = {
  btc: 'bitcoin', eth: 'ethereum', polygon: 'polygon', base: 'base', bsc: 'bsc', avaxc: 'avax',
  trx: 'tron', sol: 'solana', xrp: 'ripple', ltc: 'litecoin', doge: 'doge', bch: 'bitcoincash',
  ada: 'cardano', ton: 'ton', xlm: 'stellar',
}

// minimum native balance at the snapshot (about $1k at listing time) on networks with many deposit addresses
const MIN_BALANCE = { btc: 0.02, ltc: 25, doge: 20000, bch: 5, ada: 10000 }
const MAX_OWNERS_PER_CHAIN = 30

const evmWallet = '0xed1f81d5c57abcb707c7c7630a43520d54faba10'

const STATIC_OWNERS = {
  bitcoin: brasilBitcoin,
  ethereum: [evmWallet],
  polygon: [evmWallet],
  base: [evmWallet],
  bsc: [evmWallet],
  avax: [evmWallet],
  tron: ['TBAD2QmMFB791CL5p7BtHNxVo47LLdqRDK'],
  solana: ['3YyU2RKQSdns4qf21oTQnuLykbDG5xY8x8uAmAiCUg6a'],
  ripple: ['rMhFPCAoSiam1KecfiSMmfED2kBd1cK8kV'],
  litecoin: ['LfPt4mh2qw5oiCWBXj86M9bgtGpcpGkcUv'],
  doge: ['DSAu8S1pBgiJdMS5113Pg7DR8dRLB5fx3D', 'DURXeUVmSkkmNEDwut7vTE2dQGgxU2cVAw', 'DF6jz1MEUGxKJCKSgDiotiQTvXzhP42Nfp'],
  bitcoincash: ['1BrasiLb2KMbdtuhb1chAVnS2FvcNGfV9J'],
  cardano: ['DdzFFzCqrhsySUZm9V1xtp4zdnrwBYuSNbrtVfKuWJVvZERms2gHnFWHVdrsuzwYW6JZVQzdjrjEeR7eG7r1ACEDvpkAaRh9ggabfLG4'],
  ton: ['UQDbo76Kn8emTyfO76Aqf7XBLkGKxoLG2SOo0xssTBaxJguZ'],
  stellar: ['GCCFXSRGJWI3Q5YOK6OFBHVUIVHJJIFMRBGNQN7XMJCGWCUAZICGBQAQ'],
}

async function fetchLatestOwners() {
  const { data } = await get(REPORTS)
  // `report` is the edition the proof of reserves page currently shows; one that is still being
  // collected must not replace the last good list
  const report = data?.report
  if (!report?.id || report.status !== 'ready' || (report.collectionStatus && report.collectionStatus !== 'complete'))
    throw new Error('brasil-bitcoin: no ready proof of reserves edition found')
  const csv = await get(`${REPORTS}/${report.id}/addresses`)
  // Require the header so an error page never becomes an empty owner set
  if (typeof csv !== 'string' || !csv.startsWith('currency,')) throw new Error('brasil-bitcoin: unexpected address list format')
  sdk.log(`brasil-bitcoin: using proof of reserves edition ${report.id}`)
  return parseOwnersByChain(csv)
}

function parseOwnersByChain(csv) {
  const [header, ...lines] = csv.trim().split(/\r?\n/)
  const columns = header.split(',')
  const indexes = ['currency', 'type', 'network', 'address', 'balance'].map(c => columns.indexOf(c))
  if (indexes.includes(-1)) throw new Error('brasil-bitcoin: address list is missing expected columns')
  const [iCurrency, iType, iNetwork, iAddress, iBalance] = indexes
  const byChain = {}
  for (const line of lines) {
    const parts = line.split(',')
    if (parts[iType] !== 'on_chain') continue
    const network = parts[iNetwork]
    const chain = CHAIN_MAP[network]
    const address = (parts[iAddress] || '').trim()
    if (!chain || !address) continue
    const min = MIN_BALANCE[network]
    if (min !== undefined && (parts[iCurrency] !== network || !(+parts[iBalance] >= min))) continue
    if (!byChain[chain]) byChain[chain] = new Set()
    byChain[chain].add(address)
  }
  const owners = {}
  for (const [chain, set] of Object.entries(byChain)) {
    // this many addresses on one chain means deposit addresses were listed; querying all of them
    // would time out, so that chain keeps only its static owners
    if (set.size > MAX_OWNERS_PER_CHAIN) { sdk.log(`brasil-bitcoin: skipped ${set.size} listed addresses on ${chain}`); continue }
    owners[chain] = [...set]
  }
  // an empty result must not replace the last good cached list
  if (!Object.keys(owners).length) throw new Error('brasil-bitcoin: no reserve wallets found in the address list')
  return owners
}

const getOwners = () => getConfig('brasil-bitcoin-por', undefined, { fetcher: fetchLatestOwners })

// union of the fetched and static owners. Hex addresses compare case-insensitively and TON addresses are
// normalized, so a wallet listed in another form (EQ.. / UQ..) is not counted twice
function mergeOwners(chain, ...lists) {
  const seen = new Set()
  const owners = []
  for (let address of lists.flat()) {
    if (chain === 'ton') {
      // one invalid address makes toncenter reject the whole request
      try { address = tonAddress(address).toString() } catch (e) { continue }
    }
    const key = address.startsWith('0x') ? address.toLowerCase() : address
    if (seen.has(key)) continue
    seen.add(key)
    owners.push(address)
  }
  return owners
}

module.exports = {
  methodology: "Tracks on-chain balances of the reserve wallets listed in Brasil Bitcoin's latest proof of reserves edition at https://brasilbitcoin.com.br/prova-de-reservas/ (Merkle tree + zk-SNARK, verifier at https://github.com/brbtcoficial/proof-of-reserves-verifier). Custodian balances are not counted, and deposit addresses holding less than about $1k at the snapshot are skipped on Bitcoin, Litecoin, Dogecoin, Bitcoin Cash and Cardano. The main reserve wallets of the first edition are always included.",
}

for (const chain of new Set([...Object.values(CHAIN_MAP), ...Object.keys(STATIC_OWNERS)]))
  module.exports[chain] = { owners: async () => mergeOwners(chain, (await getOwners())[chain] || [], STATIC_OWNERS[chain] || []) }
