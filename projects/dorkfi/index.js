/**
 * DorkFi — DefiLlama TVL + Borrowed Adapter
 *
 * Chains: Algorand + Voi Network
 * Pools:
 *   Algorand: 3333688282 (Pool A), 3345940978 (Pool B)
 *   Voi:      47139778   (Pool A), 47139781   (Pool B)
 *
 * Architecture:
 *   1. Fetch live market data from DorkFi API (/market-data/{network})
 *   2. For each market, look up the market app's on-chain account to identify
 *      the underlying token (native coin or ASA balance, excluding the nToken).
 *   3. Report raw token amounts via api.add() so DeFi Llama can price them.
 *   4. ARC-200 token markets (WAD, UNIT on Voi) are hardcoded and valued via
 *      api.addUSDValue() using DorkFi's on-chain price oracle.
 *
 * Borrows use the same logic with totalScaledBorrows × borrowIndex / 1e18.
 */

const axios = require("axios");
const { getApplicationAddress, lookupAccountByID } = require("../helper/chain/algorand");

const SCALE    = BigInt("1000000000000000000"); // 1e18
const API_BASE = "https://dorkfi-api.nautilus.sh";
const NETWORK  = { algorand: "algorand-mainnet", voi: "voi-mainnet" };

const INDEXER_URL = {
  voi: "https://mainnet-idx.voi.nodely.dev",
};

// ARC-200 market IDs on Voi: underlying tokens are not visible in account.assets.
// These markets use DorkFi API's pre-computed USD value via api.addUSDValue().
// Market IDs (app IDs) that hold ARC-200 tokens as underlying:
//   420069   = UNIT (ARC-200 governance token)
//   47138068 = WAD  (ARC-200 stablecoin)
const ARC200_MARKET_IDS = new Set([420069, 47138068]);

// ── API helpers ───────────────────────────────────────────────────────────────

async function fetchMarketData(chain) {
  const { data } = await axios.get(`${API_BASE}/market-data/${NETWORK[chain]}`, { timeout: 30000 });
  if (!data.success) throw new Error(`DorkFi API error: market-data/${chain}`);
  return data.data;
}

async function fetchAnalyticsTVL(chain) {
  const { data } = await axios.get(`${API_BASE}/analytics/tvl/${NETWORK[chain]}`, { timeout: 30000 });
  if (!data.success) throw new Error(`DorkFi API error: analytics/tvl/${chain}`);
  const map = {};
  for (const m of data.data.markets || []) {
    map[`${m.appId}:${m.marketId}`] = m.tvl;
  }
  return map;
}

const INDEXER_MAX_ATTEMPTS = 3;
const INDEXER_RETRY_DELAY_MS = 1000;

function isTransientReadError(e) {
  if (!e?.isAxiosError) return false;
  const status = e.response?.status;
  return !status || status === 429 || status >= 500;
}

const accountCache = new Map();

async function lookupAccount(chain, address) {
  const cacheKey = `${chain}:${address}`;
  if (accountCache.has(cacheKey)) return accountCache.get(cacheKey);

  const promise = (async () => {
    if (chain === "algorand") {
      const { account } = await lookupAccountByID(address);
      if (!account) throw new Error(`DorkFi indexer returned no account for ${address}`);
      return account;
    }

    const url = `${INDEXER_URL[chain]}/v2/accounts/${address}`;
    let lastError;
    for (let attempt = 1; attempt <= INDEXER_MAX_ATTEMPTS; attempt++) {
      try {
        const { data } = await axios.get(url, { timeout: 45000 });
        if (!data?.account) throw new Error(`DorkFi indexer returned no account for ${address}`);
        return data.account;
      } catch (e) {
        lastError = e;
        if (attempt === INDEXER_MAX_ATTEMPTS || !isTransientReadError(e)) throw e;
        await new Promise((resolve) => setTimeout(resolve, INDEXER_RETRY_DELAY_MS * attempt));
      }
    }
    throw lastError;
  })();

  accountCache.set(cacheKey, promise);
  try {
    return await promise;
  } catch (e) {
    accountCache.delete(cacheKey);
    throw e;
  }
}

// ── Token identification ──────────────────────────────────────────────────────

/**
 * Returns { kind: "native" | "asa" | "arc200", nativeNet?, asaId?, asaAmount? }
 *
 * - "native" : market holds meaningful native ALGO/VOI (real deposit balance)
 * - "asa"    : market holds a non-nToken ASA with a real (non-sentinel) balance
 * - "arc200" : underlying is ARC-200 or unknown — use USD value fallback
 *
 * Native detection uses a high threshold (5e9 microunits ≈ 5,000 ALGO/VOI)
 * to distinguish real native deposits from mere operational min-balances.
 * ARC-200 markets are explicitly listed in ARC200_MARKET_IDS.
 */
function identifyUnderlying(market, account) {
  // ARC-200 markets are hardcoded — skip account inspection entirely
  if (ARC200_MARKET_IDS.has(Number(market.marketId))) {
    return { kind: "arc200" };
  }

  const nTokenId   = Number(market.ntokenId);
  const minBalance = account["min-balance"] || 0;
  const nativeNet  = Math.max(0, account.amount - minBalance);

  // uint64 sentinel: near-max values indicate placeholder/nToken ASAs, not real balances
  const UINT64_MAX  = BigInt("18446744073709551615");
  const SENTINEL_LO = UINT64_MAX - BigInt(1_000_000);

  const nonNToken = (account.assets || []).filter(
    (a) => a["asset-id"] !== nTokenId && a.amount > 0
  );
  const realAssets = nonNToken.filter(
    (a) => BigInt(a.amount) < SENTINEL_LO
  );

  // Native market: nativeNet > 5,000 native coins (5e9 microunits) with no real ASAs.
  // Threshold chosen to exceed all known operational min-balances (~121–1,760 VOI/ALGO)
  // while being below real deposit balances (50K+ ALGO, 206M+ VOI).
  if (nativeNet > 5_000_000_000 && realAssets.length === 0) {
    return { kind: "native", nativeNet };
  }

  // ASA market
  if (realAssets.length > 0) {
    realAssets.sort((a, b) => Number(BigInt(b.amount) - BigInt(a.amount)));
    const top = realAssets[0];
    return { kind: "asa", asaId: top["asset-id"], asaAmount: top.amount };
  }

  // ARC-200 / unknown
  return { kind: "arc200" };
}

// ── Dedup (same market may appear under multiple pools) ───────────────────────

function dedup(markets) {
  const seen = new Map();
  for (const m of markets) {
    const key = `${m.appId}:${m.marketId}`;
    if (!seen.has(key) || m.lastUpdated > seen.get(key).lastUpdated) {
      seen.set(key, m);
    }
  }
  return [...seen.values()];
}

// ── Amount helpers ────────────────────────────────────────────────────────────

function actualAmount(scaled, index) {
  return BigInt(scaled) * BigInt(index) / SCALE;
}

// ── TVL factory ───────────────────────────────────────────────────────────────

function makeTvl(chain) {
  return async function tvl(api) {
    const [markets, tvlMap] = await Promise.all([
      fetchMarketData(chain),
      fetchAnalyticsTVL(chain),
    ]);
    if (!Array.isArray(markets) || markets.length === 0) {
      throw new Error(`dorkfi: market-data/${NETWORK[chain]} returned no markets`);
    }

    for (const market of dedup(markets)) {
      const addr = getApplicationAddress(market.marketId);
      let account;
      try {
        account = await lookupAccount(chain, addr);
      } catch (e) {
        throw new Error(`dorkfi: failed to read market ${market.appId}:${market.marketId} on ${chain}: ${e.message}`, { cause: e });
      }
      const token = identifyUnderlying(market, account);

      if (token.kind === "native") {
        api.add("1", token.nativeNet);
      } else if (token.kind === "asa") {
        api.add(String(token.asaId), token.asaAmount);
      } else {
        // ARC-200 fallback — use DorkFi API's pre-computed USD value
        const key = `${market.appId}:${market.marketId}`;
        const usd = tvlMap[key] || 0;
        if (usd > 0) {
          api.addUSDValue(usd);
        } else if (market.paused !== true && BigInt(market.totalScaledDeposits || 0) > 0n) {
          throw new Error(`dorkfi: analytics/tvl/${NETWORK[chain]} missing TVL for market ${key}`);
        }
      }
    }
  };
}

// ── Borrowed factory ──────────────────────────────────────────────────────────

function makeBorrowed(chain) {
  return async function borrowed(api) {
    const markets = await fetchMarketData(chain);

    // Borrow USD for ARC-200 markets: baseUnits × price / 1e30 = USD value
    function borrowUsdFromPrice(borrowAmt, priceStr) {
      const priceRaw = BigInt(priceStr || "0");
      if (priceRaw === 0n || borrowAmt === 0n) return 0;
      return Number(borrowAmt) * Number(priceRaw) / 1e30;
    }

    for (const market of dedup(markets)) {
      const borrowAmt = actualAmount(market.totalScaledBorrows, market.borrowIndex);
      if (borrowAmt === 0n) continue;

      const addr = getApplicationAddress(market.marketId);
      let account;
      try {
        account = await lookupAccount(chain, addr);
      } catch (e) {
        throw new Error(`dorkfi: failed to read borrow market ${market.appId}:${market.marketId} on ${chain}: ${e.message}`, { cause: e });
      }
      const token = identifyUnderlying(market, account);

      if (token.kind === "native") {
        api.add("1", borrowAmt.toString());
      } else if (token.kind === "asa") {
        api.add(String(token.asaId), borrowAmt.toString());
      } else {
        // ARC-200 fallback — compute borrow USD from API price oracle
        const usd = borrowUsdFromPrice(borrowAmt, market.price);
        if (usd > 0) api.addUSDValue(usd);
      }
    }
  };
}

// ── Exports ───────────────────────────────────────────────────────────────────

module.exports = {
  timetravel: false,
  methodology:
    "TVL counts all assets deposited into DorkFi lending pools on Algorand and " +
    "Voi Network. Native coins (ALGO/VOI) and ASAs are read from market contract " +
    "accounts. ARC-200 token markets (WAD, UNIT on Voi) use DorkFi's on-chain " +
    "price oracle via the DorkFi API. Borrowed reflects outstanding loans computed " +
    "from totalScaledBorrows × borrowIndex / 1e18.",
  algorand: {
    tvl:      makeTvl("algorand"),
    borrowed: makeBorrowed("algorand"),
  },
  voi: {
    tvl:      makeTvl("voi"),
    borrowed: makeBorrowed("voi"),
  },
};
