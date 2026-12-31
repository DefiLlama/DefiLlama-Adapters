const sdk = require('@defillama/sdk')
const { PublicKey } = require('@solana/web3.js')
const { bs58 } = require('@project-serum/anchor/dist/cjs/utils/bytes')
const { getConnection, getMultipleAccounts, decodeAccount, sumTokens2 } = require('../helper/solana')
const { getCache, setCache } = require('../helper/cache')
const { POSITION_V2_DISCRIMINATOR } = require('../helper/utils/solana/layouts/meteora-dlmm-layout')

const HAWKFI_PROGRAM = new PublicKey('FqGg2Y1FNxMiGd51Q6UETixQWkF5fB92MysbYogRJb3P')
const DLMM_PROGRAM = new PublicKey('LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo')

const USER_PDA_DISCRIMINATOR = bs58.encode(Buffer.from('9011f207136bad76', 'hex'))
const BINS_PER_ARRAY = 70
const DLMM_POSITION_BASE_SIZE = 8120 // resized positions append 112 bytes per extra bin, liquidity share first
const DLMM_EXTRA_BIN_SIZE = 112

const CACHE_PROJECT = 'hawksight'
const CACHE_KEY = 'solana-dlmm-positions'
const LEGACY_CACHE_KEY = 'solana-dlmm-empty-owners' // { emptyOwners: { owner: checkedAt } } of the previous approach, used as a seed
// The runner kills the adapter after 20 minutes. Owner scans stop well before that so the run always ends by itself,
// and progress is saved by time so a killed run still leaves the next one less to do.
const BOOTSTRAP_SCAN_BUDGET_MS = 16 * 60 * 1000
const SCAN_BUDGET_MS = 8 * 60 * 1000
const CHECKPOINT_INTERVAL_MS = 60 * 1000
const MIN_RECHECK_SECONDS = 6 * 3600
const ACTIVE_OWNER_WEIGHT = 8 // owners holding a position are re-checked this many times as often as empty ones

const readU128 = (data, offset) => data.readBigUInt64LE(offset) + (data.readBigUInt64LE(offset + 8) << 64n)

async function getUserPdas(connection) {
  const accounts = await connection.getProgramAccounts(HAWKFI_PROGRAM, {
    filters: [{ dataSize: 752 }, { memcmp: { offset: 0, bytes: USER_PDA_DISCRIMINATOR } }],
    dataSlice: { offset: 0, length: 0 },
  })
  return accounts.map(({ pubkey }) => pubkey.toBase58())
}

// Positions can only be found per owner: scanning all DLMM positions exceeds the RPC's scan limit, even sharded by owner
// byte, and one owner scan takes seconds on the production RPC (~170 scans fit in a 20 minute run, there are ~26k owners).
// So the positions found are remembered and read by address on every run, which is cheap, while the owner scans that
// discover new positions go round all owners over many runs: never-checked owners first, then the ones checked longest
// ago, owners that hold a position 8x as often.
// The previous version re-scanned every owner that holds a position (~1.5k) on every run, which alone is hours of scans,
// so no run ever finished.
// Until every owner has been checked once the adapter throws instead of reporting a partial tvl; the progress is kept.
async function getPositionAccounts(connection) {
  const owners = await getUserPdas(connection)
  const ownerSet = new Set(owners)
  let cache = await getCache(CACHE_PROJECT, CACHE_KEY)
  if (!cache.checked) {
    const { emptyOwners = {} } = await getCache(CACHE_PROJECT, LEGACY_CACHE_KEY)
    cache = { checked: emptyOwners, positions: {}, bootstrapped: false }
  }
  const checked = {} // owner -> last scan (unix seconds)
  for (const owner of owners) if (cache.checked[owner]) checked[owner] = cache.checked[owner]
  const positions = {} // position address -> owner
  for (const [position, owner] of Object.entries(cache.positions ?? {})) if (ownerSet.has(owner)) positions[position] = owner
  let bootstrapped = !!cache.bootstrapped

  const now = Math.floor(Date.now() / 1000)
  const activeOwners = new Set(Object.values(positions))
  const dueness = (owner) => checked[owner] === undefined ? Infinity : (now - checked[owner]) * (activeOwners.has(owner) ? ACTIVE_OWNER_WEIGHT : 1)
  const queue = owners
    .filter(owner => checked[owner] === undefined || now - checked[owner] > MIN_RECHECK_SECONDS / (activeOwners.has(owner) ? ACTIVE_OWNER_WEIGHT : 1))
    .map(owner => [owner, dueness(owner)])
    .sort((a, b) => b[1] - a[1])
    .map(([owner]) => owner)

  const save = () => setCache(CACHE_PROJECT, CACHE_KEY, { checked, positions, bootstrapped })
  const fetched = {} // position address -> account, for the positions found in this run
  const budget = bootstrapped ? SCAN_BUDGET_MS : BOOTSTRAP_SCAN_BUDGET_MS
  const start = Date.now()
  let lastCheckpoint = start
  let scanned = 0
  // One owner at a time: parallel scans get rate-limited (429) by the RPC.
  for (const owner of queue) {
    if (Date.now() - start > budget) break
    // no dataSize filter: resized positions are larger than the base PositionV2 account
    const rows = await connection.getProgramAccounts(DLMM_PROGRAM, {
      filters: [
        { memcmp: { offset: 0, bytes: bs58.encode(POSITION_V2_DISCRIMINATOR) } },
        { memcmp: { offset: 40, bytes: owner } },
      ],
    })
    for (const [position, positionOwner] of Object.entries(positions)) if (positionOwner === owner) delete positions[position]
    for (const { pubkey, account } of rows) {
      positions[pubkey.toBase58()] = owner
      fetched[pubkey.toBase58()] = account
    }
    checked[owner] = Math.floor(Date.now() / 1000)
    scanned++
    if (Date.now() - lastCheckpoint >= CHECKPOINT_INTERVAL_MS) {
      sdk.log(`hawksight: scanned ${scanned}/${queue.length} due owners, ${Object.keys(positions).length} positions known`)
      await save()
      lastCheckpoint = Date.now()
    }
  }

  const neverChecked = owners.filter(owner => checked[owner] === undefined).length
  if (!neverChecked) bootstrapped = true
  if (!bootstrapped) {
    await save()
    throw new Error(`hawksight: first scan of the position owners is still in progress (${owners.length - neverChecked}/${owners.length} owners checked), tvl is reported once it completes`)
  }

  // positions found in earlier runs are read by address, a closed one comes back empty and is forgotten
  const known = Object.keys(positions).filter(position => !fetched[position])
  const infos = await getMultipleAccounts(known)
  infos.forEach((info, i) => {
    const stillOwned = info && info.owner.equals(DLMM_PROGRAM) && info.data.length >= DLMM_POSITION_BASE_SIZE
      && new PublicKey(info.data.subarray(40, 72)).toBase58() === positions[known[i]]
    if (stillOwned) fetched[known[i]] = info
    else delete positions[known[i]]
  })
  await save()
  sdk.log(`hawksight: ${Object.keys(positions).length} positions, ${scanned} owners scanned this run, ${queue.length - scanned} still due`)
  return Object.keys(positions).map(position => fetched[position])
}

async function tvl(api) {
  const connection = getConnection(api.chain)

  const positions = (await getPositionAccounts(connection)).map(info => {
    const position = decodeAccount('meteoraPosition', info)
    const shares = position.liquidityShares.map(share => BigInt(share.toString()))
    for (let offset = DLMM_POSITION_BASE_SIZE; offset < info.data.length; offset += DLMM_EXTRA_BIN_SIZE)
      shares.push(readU128(info.data, offset))
    return { lbPair: position.lbPair, lower: Number(position.lowerBinId), upper: Number(position.upperBinId), shares }
  })

  const binArrayKey = (lbPair, binId) => {
    const index = Buffer.alloc(8)
    index.writeBigInt64LE(BigInt(Math.floor(binId / BINS_PER_ARRAY)))
    return PublicKey.findProgramAddressSync([Buffer.from('bin_array'), lbPair.toBuffer(), index], DLMM_PROGRAM)[0].toBase58()
  }

  const pairKeys = [...new Set(positions.map(p => p.lbPair.toBase58()))]
  const binArrayKeys = new Set()
  for (const { lbPair, lower, upper, shares } of positions)
    for (let binId = lower; binId <= upper; binId++)
      if (shares[binId - lower] > 0n) binArrayKeys.add(binArrayKey(lbPair, binId))
  const binArrayList = [...binArrayKeys]

  const pairs = {}
  ;(await getMultipleAccounts(pairKeys)).forEach((info, i) => pairs[pairKeys[i]] = decodeAccount('meteoraLbPair', info))
  const binArrays = {}
  ;(await getMultipleAccounts(binArrayList)).forEach((info, i) => { if (info) binArrays[binArrayList[i]] = decodeAccount('meteoraBinArray', info) })

  for (const { lbPair, lower, upper, shares } of positions) {
    const pair = pairs[lbPair.toBase58()]
    let amountX = 0n
    let amountY = 0n
    for (let binId = lower; binId <= upper; binId++) {
      const share = shares[binId - lower]
      if (!share) continue
      const binArray = binArrays[binArrayKey(lbPair, binId)]
      if (!binArray) throw new Error(`Missing Meteora bin array for ${lbPair.toBase58()} bin ${binId}`)
      const bin = binArray.bins[binId - Number(binArray.index) * BINS_PER_ARRAY]
      const supply = BigInt(bin.liquiditySupply.toString())
      if (!supply) continue
      amountX += share * BigInt(bin.amountX.toString()) / supply
      amountY += share * BigInt(bin.amountY.toString()) / supply
    }
    api.add(pair.tokenXMint.toBase58(), amountX.toString())
    api.add(pair.tokenYMint.toBase58(), amountY.toString())
  }
}

module.exports = {
  timetravel: false,
  doublecounted: true,
  isHeavyProtocol: true,
  methodology: 'Counts the principal of Meteora DLMM positions owned by HawkFi user accounts (PDAs of the HawkFi program), valued from the pools\' on-chain state. Unclaimed fees and rewards are excluded. HawkFi-managed Orca Whirlpool positions are not included. These positions are also counted by Meteora.',
  solana: {
    tvl,
    staking: () => sumTokens2({ tokenAccounts: ['2eFeetCpZJprr67F2dToT52BbSkdeqKZT6hmVdVG14eU'] }),
  },
}
