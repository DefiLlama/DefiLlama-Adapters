/**
 * MemeDeck TVL adapter for DefiLlama-Adapters.
 *
 * Copy to: DefiLlama-Adapters/projects/memedeck/index.js
 *
 * TVL = native locked on bonding issuers
 *     + native side of graduated AMM/LP pools × 2
 *
 * Address/pool discovery comes from MemeDeck public APIs; balances are read on-chain.
 */
const ADDRESSES = require("../helper/coreAssets.json");
const { get, post } = require("../helper/http");

const XRPL_TVL_URL = "https://xrp.memedeck.fun/api/defillama/tvl";
const STELLAR_TVL_URL = "https://xlm.memedeck.fun/api/defillama/tvl";
const XRPL_RPC = "https://xrplcluster.com";
const STELLAR_HORIZON = "https://horizon.stellar.org";

async function xrplAccountInfo(account) {
  const res = await post(XRPL_RPC, {
    method: "account_info",
    params: [{ account, ledger_index: "validated" }],
  });
  if (res.result?.error === "actNotFound") return null;
  if (res.result?.status === "error") return null;
  return res.result?.account_data ?? null;
}

/** XRP balance in drops (raw). */
async function xrplXrpDrops(account) {
  const data = await xrplAccountInfo(account);
  if (!data?.Balance) return 0;
  const drops = Number(data.Balance);
  return Number.isFinite(drops) && drops > 0 ? drops : 0;
}

/**
 * Prefer amm_info XRP amount; fall back to AMM account Balance.
 * Returns XRP in drops.
 */
async function xrplAmmNativeDrops(pool) {
  const asset = { currency: "XRP" };
  const asset2 = {
    currency: pool.currency,
    issuer: pool.issuer,
  };
  try {
    const res = await post(XRPL_RPC, {
      method: "amm_info",
      params: [{ asset, asset2, ledger_index: "validated" }],
    });
    const amm = res.result?.amm;
    if (amm) {
      const amount = amm.amount;
      const amount2 = amm.amount2;
      let xrp = 0;
      if (typeof amount === "string") xrp = Number(amount);
      else if (typeof amount2 === "string") xrp = Number(amount2);
      if (Number.isFinite(xrp) && xrp > 0) {
        // amm_info returns XRP as decimal string (not drops)
        return Math.round(xrp * 1e6);
      }
    }
  } catch {
    // fall through to account balance
  }
  return xrplXrpDrops(pool.poolId);
}

async function stellarNativeBalance(account) {
  try {
    const data = await get(`${STELLAR_HORIZON}/accounts/${account}`);
    const native = (data.balances || []).find((b) => b.asset_type === "native");
    const xlm = native ? Number(native.balance) : 0;
    if (!Number.isFinite(xlm) || xlm <= 0) return 0;
    return Math.round(xlm * 1e7); // stroops
  } catch {
    return 0;
  }
}

async function stellarPoolNativeStroops(poolId) {
  try {
    const data = await get(`${STELLAR_HORIZON}/liquidity_pools/${poolId}`);
    const native = (data.reserves || []).find(
      (r) => r.asset === "native"
    );
    const xlm = native ? Number(native.amount) : 0;
    if (!Number.isFinite(xlm) || xlm <= 0) return 0;
    return Math.round(xlm * 1e7);
  } catch {
    return 0;
  }
}

async function tvlXrpl(api) {
  const payload = await get(XRPL_TVL_URL);
  const issuers = payload.bondingIssuers || [];
  const pools = payload.graduatedPools || [];

  for (const issuer of issuers) {
    const drops = await xrplXrpDrops(issuer);
    if (drops > 0) api.add(ADDRESSES.ripple.XRP, drops);
  }

  for (const pool of pools) {
    const drops = await xrplAmmNativeDrops(pool);
    // Count both sides of a balanced XRP/token AMM
    if (drops > 0) api.add(ADDRESSES.ripple.XRP, drops * 2);
  }
}

async function tvlStellar(api) {
  const payload = await get(STELLAR_TVL_URL);
  const issuers = payload.bondingIssuers || [];
  const pools = payload.graduatedPools || [];

  for (const issuer of issuers) {
    const stroops = await stellarNativeBalance(issuer);
    if (stroops > 0) api.add("XLM", stroops);
  }

  for (const pool of pools) {
    const stroops = await stellarPoolNativeStroops(pool.poolId);
    if (stroops > 0) api.add("XLM", stroops * 2);
  }
}

module.exports = {
  timetravel: false,
  misrepresentedTokens: false,
  methodology:
    "Counts XRP/XLM locked in MemeDeck bonding issuer accounts plus native reserves (×2) in graduated AMM/LP pools. Discovery list from MemeDeck APIs; balances read on-chain.",
  ripple: { tvl: tvlXrpl },
  stellar: { tvl: tvlStellar },
};
