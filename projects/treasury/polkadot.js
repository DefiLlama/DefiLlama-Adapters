const sdk = require('@defillama/sdk')
const { getStorage, getStorageEntries, stateCall, stripHasher, getSystemAccount, ss58Decode, encodeU32, encodeU128, encodeCompact, decodeUint, ScaleReader } = require('../helper/chain/substrate')

const RELAY_CHAIN_TREASURY = "13UVJyLnbVp9RBZYFwFGyDvVd1y27Tt8tkntv6Q7JVPhFsTB";
const ASSET_HUB_TREASURY = "14xmwinmCEz6oRrFdczHKqHgWNMiCysE2KrA4jXXAAM1Eogk";
const ASSET_HUB_FELLOWSHIP_SALARY = "13w7NdvSR1Af8xsQTArDtZmVvjE8XhWNdL4yed3iFHrUNCnS";
const ASSET_HUB_FELLOWSHIP_SUB_TREASURY = "16VcQSRcMFy6ZHVjBvosKmo7FKqTb8ZATChDYo8ibutzLnos";
const ASSET_HUB_MYTHOS_TREASURY = "13gYFscwJFJFqFMNnttzuTtMrApUEmcUARtgFubbChU9g6mh";
const HDX_FELLOWSHIP_SALARY_SWAP = "7KQx4f7yU3hqZHfvDVnSfe6mpgAT8Pxyr67LXHV6nsbZo3Tm";
const HDX_TREASURY_STABLES_SWAP_ONE = "7LcF8b5GSvajXkSChhoMFcGDxF9Yn9unRDceZj1Q6NYox8HY";
const HDX_TREASURY_STABLES_SWAP_TWO = "7KCp4eenFS4CowF9SpQE5BBCj5MtoBA3K811tNyRmhLfH1aV";
// pure proxies of the relay chain's account on Hydration, for the DOT -> USDT/USDC swaps of referenda 1501 and 1729
const HDX_TREASURY_STABLES_SWAP_THREE = "7N4oFqXKgeTXo6CMSY9BVZdHP5J3RhQXY77Fe7qmQwjcxa1w";
const HDX_TREASURY_STABLES_SWAP_FOUR = "7KuHrDdWdFs53fRPpzZXngS6wdymqAQ398VYUuyYkQwXpE4j";
const HYDRATION_OMNIPOOL = "7L53bUTBbfuj14UpdCNPwmgzzHSsrsTWBHX5pys32mVWM3C1";

// The treasury pallet account (PalletId py/trsry) has the same AccountId on the relay chain and on Asset Hub.
// Since the Asset Hub migration (2025-11-04) the treasury funds sit under it on Asset Hub;
// ASSET_HUB_TREASURY is the account the relay treasury used on Asset Hub before that.
const ASSET_HUB_ADDRESSES = [RELAY_CHAIN_TREASURY, ASSET_HUB_TREASURY, ASSET_HUB_FELLOWSHIP_SALARY, ASSET_HUB_FELLOWSHIP_SUB_TREASURY]
const HYDRATION_ADDRESSES = [HDX_FELLOWSHIP_SALARY_SWAP, HDX_TREASURY_STABLES_SWAP_ONE, HDX_TREASURY_STABLES_SWAP_TWO, HDX_TREASURY_STABLES_SWAP_THREE, HDX_TREASURY_STABLES_SWAP_FOUR]

const ASSET_HUB_ASSETS = { 'usd-coin': { id: 1337, decimals: 6 }, tether: { id: 1984, decimals: 6 } }
const HYDRATION_ASSETS = { tether: { id: 10, decimals: 6 }, 'usd-coin': { id: 22, decimals: 6 } }
// DOT, and aDOT (DOT supplied to the Hydration money market, redeemable 1:1)
const HYDRATION_DOT_ASSETS = [5, 1001]
const OMNIPOOL_NFT_COLLECTION = 1337n

const DOT_DECIMALS = 1e10;
const MYTHOS_DECIMALS = 1e18;

const RELAY = 'polkadot_relay'
const ASSET_HUB = 'polkadot_assethub'
const HYDRATION = 'hydration'

// MYTH on asset hub is a foreign asset keyed by its XCM Location { parents: 1, interior: X1([Parachain(3369)]) }
const MYTHOS_LOCATION = Buffer.concat([Buffer.from([1, 1, 0]), encodeCompact(3369)])

// Runs for a timestamp older than this are historical (backfill/refill) runs, same rule as helper/chain/polkadot.js
const HISTORICAL_THRESHOLD = 2 * 60 * 60
const blockHashes = {}

// block hash to read `chain` at, undefined (latest state) for live runs
async function getBlockHash(api, chain) {
  if (!api.timestamp || api.timestamp > Date.now() / 1e3 - HISTORICAL_THRESHOLD) return undefined
  const key = `${chain}:${api.timestamp}`
  if (!blockHashes[key])
    blockHashes[key] = sdk.chains.substrate.getBlockAtTimestamp({ chain, timestamp: api.timestamp })
      .then(({ hash }) => hash)
      .catch(e => { delete blockHashes[key]; throw e }) // let the next call retry
  return blockHashes[key]
}

async function getDotBalance(chain, address, at) {
  const { free, reserved } = await getSystemAccount(chain, address, { at })
  return Number(free + reserved) / DOT_DECIMALS
}

// pallet_assets Assets.Account(AssetId: Blake2_128Concat, AccountId: Blake2_128Concat) => AssetAccount { balance: u128, ... }
async function getAssetHubAssetBalance(pallet, assetKey, address, at) {
  const value = await getStorage(ASSET_HUB, {
    pallet, item: 'Account', at,
    keys: [{ hasher: 'Blake2_128Concat', key: assetKey }, { hasher: 'Blake2_128Concat', key: ss58Decode(address) }],
  })
  return decodeUint(value)
}

// CurrenciesApi_account(asset id, account) => { free, reserved, frozen }, covers both orml tokens and ERC20s such as aDOT
async function getHydrationBalance(address, assetId, at) {
  const reader = new ScaleReader(await stateCall(HYDRATION, 'CurrenciesApi_account', Buffer.concat([encodeU32(assetId), ss58Decode(address)]), { at }))
  return reader.u128() + reader.u128()
}

// DOT and aDOT redeemable from the Omnipool positions (NFTs) an account owns, before the withdrawal fee.
// Same math as calculate_remove_liquidity_state_changes in hydration-node math/src/omnipool/math.rs
async function getOmnipoolDot(address, at) {
  const nfts = await getStorageEntries(HYDRATION, {
    pallet: 'Uniques', item: 'Account', at,
    keys: [{ hasher: 'Blake2_128Concat', key: ss58Decode(address) }, { hasher: 'Blake2_128Concat', key: encodeU128(OMNIPOOL_NFT_COLLECTION) }],
  })
  let total = 0n
  for (const { rest } of nfts) {
    const position = await getStorage(HYDRATION, { pallet: 'Omnipool', item: 'Positions', key: stripHasher(rest, 'Blake2_128Concat'), hasher: 'Blake2_128Concat', at })
    if (!position) continue
    const p = new ScaleReader(position)
    const assetId = p.u32()
    p.u128() // amount deposited
    const shares = p.u128(), priceNumerator = p.u128(), priceDenominator = p.u128()
    if (!HYDRATION_DOT_ASSETS.includes(assetId)) continue

    const a = new ScaleReader(await getStorage(HYDRATION, { pallet: 'Omnipool', item: 'Assets', key: encodeU32(assetId), hasher: 'Blake2_128Concat', at }))
    const hubReserve = a.u128(), totalShares = a.u128()
    const reserve = await getHydrationBalance(HYDRATION_OMNIPOOL, assetId, at)
    const hubAtEntryPrice = priceNumerator * reserve / priceDenominator
    // below the entry price the pool keeps part of the shares
    const sharesOut = hubReserve < hubAtEntryPrice ? shares * 2n * hubReserve / (hubAtEntryPrice + hubReserve) : shares
    total += reserve * sharesOut / totalShares
  }
  return total
}

async function tvl(api) {
  const assetHubAt = await getBlockHash(api, ASSET_HUB)
  const hydrationAt = await getBlockHash(api, HYDRATION)

  for (const address of ASSET_HUB_ADDRESSES)
    for (const [cgId, { id, decimals }] of Object.entries(ASSET_HUB_ASSETS))
      api.addCGToken(cgId, Number(await getAssetHubAssetBalance('Assets', encodeU32(id), address, assetHubAt)) / 10 ** decimals)

  for (const address of HYDRATION_ADDRESSES)
    for (const [cgId, { id, decimals }] of Object.entries(HYDRATION_ASSETS))
      api.addCGToken(cgId, Number(await getHydrationBalance(address, id, hydrationAt)) / 10 ** decimals)

  // the MYTH moved to the treasury pallet account on 2026-02-05
  for (const address of [ASSET_HUB_MYTHOS_TREASURY, RELAY_CHAIN_TREASURY])
    api.addCGToken('mythos', Number(await getAssetHubAssetBalance('ForeignAssets', MYTHOS_LOCATION, address, assetHubAt)) / MYTHOS_DECIMALS)
  return api.getBalances();
}

async function ownTokens(api) {
  const relayAt = await getBlockHash(api, RELAY)
  const assetHubAt = await getBlockHash(api, ASSET_HUB)
  // live runs also read one block, so DOT moving between an account and the Omnipool isn't counted twice
  const hydrationAt = await getBlockHash(api, HYDRATION) ?? await sdk.chains.substrate.getFinalizedHead({ chain: HYDRATION })

  api.addCGToken('polkadot', await getDotBalance(RELAY, RELAY_CHAIN_TREASURY, relayAt))
  for (const address of ASSET_HUB_ADDRESSES)
    api.addCGToken('polkadot', await getDotBalance(ASSET_HUB, address, assetHubAt))
  for (const address of HYDRATION_ADDRESSES) {
    for (const id of HYDRATION_DOT_ASSETS)
      api.addCGToken('polkadot', Number(await getHydrationBalance(address, id, hydrationAt)) / DOT_DECIMALS)
    api.addCGToken('polkadot', Number(await getOmnipoolDot(address, hydrationAt)) / DOT_DECIMALS)
  }
  return api.getBalances();
}

module.exports = {
  methodology:
    "TVL is calculated by summing up the balances across three chains: Relay Chain (DOT), Asset Hub (DOT, USDC, USDT, MYTHOS), and Hydration (DOT, aDOT, USDC, USDT, and the DOT redeemable from Omnipool positions). The balances are fetched directly from the respective chain's treasury and related addresses.",
  polkadot: { tvl, ownTokens, },
};
