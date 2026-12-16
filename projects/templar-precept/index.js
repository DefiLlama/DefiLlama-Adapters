const { callSoroban } = require("../helper/chain/stellar");
const { getConfig } = require("../helper/cache");
const methodologies = require("../helper/methodologies");

// Templar's deployment registry for Precept: every contract it deployed on
// mainnet, one JSON object per line. New pools are added by the pool-deploy
// workflow, so they are counted without changes here.
const REGISTRY_URL = "https://raw.githubusercontent.com/Templar-Protocol/precept/main/registry/mainnet.jsonl";
const SCALAR_12 = 10n ** 12n; // d_rate fixed-point scalar, as in Blend v2

// savUSD (Avant, Stellar SAC CBW5332J...CPQB, 7 decimals) has no DefiLlama price,
// so its balance would be dropped from TVL. Value it in USD with the RedStone
// savUSD/USD fundamental price on Stellar, read from RedStone's SEP-40 wrapper.
// The Avalanche savUSD DEX liquidity is thin, so its market price is easier to
// manipulate; the oracle price is not. Remove this once coins.llama.fi prices
// the Stellar token.
const SAVUSD = "CBW5332J2RUTSOIUESSNBNLESPEIEUG6G4LOQOAM6IP3ANORCMN5CPQB";
const SAVUSD_DECIMALS = 7n;
const REDSTONE_USD_WRAPPER = "CBMGLKUQZVSAIL5CPDDAWSUY7MAKXISHMOZEVLMBUWBMFGHRJSR4WYRF";
// SEP-40 Asset::Stellar(savUSD), passed as the enum's [variant, value] vec
const SAVUSD_ORACLE_ASSET = { type: "vec", value: [{ type: "symbol", value: "Stellar" }, { type: "address", value: SAVUSD }] };
const MAX_PRICE_AGE = 24 * 60 * 60; // seconds; the wrapper's resolution is 12 h

let _savUsdPrice;
// RedStone savUSD/USD price as { price, decimals, timestamp } (price scaled by 10^decimals).
// A cached quote is reused only while it is still within MAX_PRICE_AGE. Fails closed:
// a missing, non-positive or stale price throws instead of counting savUSD at a guessed value.
async function getSavUsdPrice() {
  if (_savUsdPrice) {
    const cached = await _savUsdPrice;
    if (Math.floor(Date.now() / 1000) - cached.timestamp <= MAX_PRICE_AGE) return cached;
    _savUsdPrice = undefined; // cached quote aged out; read again
  }
  if (!_savUsdPrice) _savUsdPrice = (async () => {
    const [base, decimals, data] = await Promise.all([
      callSoroban(REDSTONE_USD_WRAPPER, "base"),
      callSoroban(REDSTONE_USD_WRAPPER, "decimals"),
      callSoroban(REDSTONE_USD_WRAPPER, "lastprice", [SAVUSD_ORACLE_ASSET]),
    ]);
    if (!Array.isArray(base) || base[0] !== "Other" || base[1] !== "USD")
      throw new Error(`templar-precept: RedStone wrapper base is not USD: ${JSON.stringify(base)}`);
    if (!data || data.price === undefined || data.price === null || data.timestamp === undefined)
      throw new Error("templar-precept: RedStone has no savUSD price");
    const price = BigInt(data.price);
    if (price <= 0n) throw new Error(`templar-precept: RedStone savUSD price is not positive: ${price}`);
    const timestamp = Number(data.timestamp);
    const age = Math.floor(Date.now() / 1000) - timestamp;
    if (age > MAX_PRICE_AGE)
      throw new Error(`templar-precept: RedStone savUSD price is stale (${age}s old, max ${MAX_PRICE_AGE}s)`);
    return { price, decimals: BigInt(decimals), timestamp };
  })().catch((e) => {
    _savUsdPrice = undefined;
    throw e;
  });
  return _savUsdPrice;
}

async function add(api, asset, amount) {
  amount = BigInt(amount);
  if (asset !== SAVUSD) return api.add(asset, amount.toString());
  if (amount === 0n) return;
  const { price, decimals } = await getSavUsdPrice();
  // raw savUSD (7 decimals) * oracle price (oracle decimals) -> USD, kept to 1e-6 USD
  const microUsd = (amount * price * 10n ** 6n) / 10n ** (SAVUSD_DECIMALS + decimals);
  api.addUSDValue(Number(microUsd) / 1e6);
}

// Every registered pool, retired ones included: "retired" is a registry label,
// the pool still holds funds its depositors can withdraw.
async function getPools() {
  const registry = await getConfig("templar-precept", REGISTRY_URL);
  if (typeof registry !== "string") throw new Error("templar-precept: registry unavailable and no cached copy");
  const pools = registry.trim().split("\n").map((line) => JSON.parse(line))
    .filter((r) => r.kind === "contract" && r.network === "mainnet" && r.role === "pool")
    .map((r) => r.id);
  if (!pools.length) throw new Error("templar-precept: no pools in the registry");
  return pools;
}

let _poolAssets;
// [{ pool, assets: [address] }] for every pool; a failure is not kept, so the next run reads again
async function getPoolAssets() {
  if (!_poolAssets) _poolAssets = (async () => {
    const out = [];
    for (const pool of await getPools())
      out.push({ pool, assets: await callSoroban(pool, "get_reserve_list") });
    return out;
  })().catch((e) => {
    _poolAssets = undefined;
    throw e;
  });
  return _poolAssets;
}

// tvl: actual token balances held by each pool contract. No read is skipped:
// a failed run is better than one that under-reports.
async function tvl(api) {
  for (const { pool, assets } of await getPoolAssets())
    for (const asset of assets)
      await add(api, asset, await callSoroban(asset, "balance", [pool]));
}

// borrowed: outstanding debt from each reserve's accounting (d_supply * d_rate)
async function borrowed(api) {
  for (const { pool, assets } of await getPoolAssets())
    for (const asset of assets) {
      const { data } = await callSoroban(pool, "get_reserve", [asset]);
      await add(api, asset, (data.d_supply * data.d_rate) / SCALAR_12);
    }
}

module.exports = {
  timetravel: false,
  start: "2026-10-27",
  methodology: `${methodologies.lendingMarket}. TVL is the on-chain token balances held by every Precept pool in the Templar deployment registry; borrowed is each reserve's outstanding debt (d_supply * d_rate).`,
  stellar: {
    tvl, borrowed,
  },
};
