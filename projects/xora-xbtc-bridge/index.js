// DefiLlama TVL adapter template for XORA XBTC Bridge (HIP-1 #1340, @1195).
// Submit to DefiLlama/DefiLlama-Adapters as projects/xora-xbtc-bridge/index.js
// from an isolated XORA-only GitHub identity once BTC reserve TVL scales.

const STATUS_URL = 'https://xora.finance/api/xbtc/status';
const MAX_POR_AGE_MS = 3600_000;
const methodology =
  'Native Bitcoin held in 2-of-3 P2WSH multisig bridge custody backing circulating XBTC (Hyperliquid HIP-1 #1340, spot @1195), verified via live Proof-of-Reserves API.';

function unsignedInteger(value, field) {
  if (typeof value === 'string' && /^\d+$/.test(value)) value = Number(value);
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(`Invalid ${field}`);
  return value;
}

const UNAVAILABLE = Symbol('unavailable');

// Retry transport failures once, before validating or recording any balance.
async function readStatus(fetchImpl) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    let res;
    try {
      res = await fetchImpl(STATUS_URL, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) return await res.json();
    } catch (error) {
      if (error instanceof SyntaxError) throw error;
      if (attempt === 1) continue;
      return UNAVAILABLE;
    }
    if (res.status !== 429 && res.status < 500) {
      throw new Error(`XORA XBTC status HTTP ${res.status}`);
    }
  }
  return UNAVAILABLE;
}

async function fetchVerifiedXbtcBridgeTvl(api, {
  nowMs, fetchImpl = globalThis.fetch, maxPorAgeMs = MAX_POR_AGE_MS,
} = {}) {
  const data = await readStatus(fetchImpl);
  if (data === UNAVAILABLE) {
    console.warn('XORA XBTC status unavailable after two attempts. Skipping TVL.');
    return;
  }
  if (data?.paused === true || data?.emergencyPaused === true) {
    throw new Error('XORA XBTC bridge paused');
  }
  const por = data?.proofOfReserves;
  if (por?.status !== 'solvent' || por.reservesVerified !== true || por.solvent !== true) {
    throw new Error('XORA XBTC proofOfReserves unverified or insolvent');
  }

  const now = nowMs === undefined ? Date.now() : nowMs;
  if (!Number.isSafeInteger(now) || !Number.isSafeInteger(maxPorAgeMs) || maxPorAgeMs < 0) {
    throw new Error('Invalid PoR freshness configuration');
  }
  const { updatedAt } = por;
  const timestamp = typeof updatedAt === 'string' ? Date.parse(updatedAt) : NaN;
  if (!Number.isFinite(timestamp) || !/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(updatedAt)) {
    throw new Error('Invalid proofOfReserves.updatedAt');
  }
  if (timestamp > now + 60_000) throw new Error('PoR updatedAt is in the future');
  if (now - timestamp > maxPorAgeMs) throw new Error('Stale PoR updatedAt');
  if (unsignedInteger(por.coverageRatioBps, 'coverageRatioBps') < 10_000) {
    throw new Error('XORA XBTC undercollateralized (coverageRatioBps below 10000)');
  }
  const reserveSats = unsignedInteger(por.confirmedBtcReserveSats, 'confirmedBtcReserveSats');
  api.addCGToken('bitcoin', reserveSats / 1e8);
}

async function tvl(api) {
  return fetchVerifiedXbtcBridgeTvl(api);
}

module.exports = { timetravel: false, methodology, hyperliquid: { tvl } };
// DefiLlama enumerates chain keys. Keep the HyperEVM alias and test helper
// out of that list so the same reserves cannot be counted twice.
Object.defineProperties(module.exports, {
  hyperevm: { value: module.exports.hyperliquid },
  fetchVerifiedXbtcBridgeTvl: { value: fetchVerifiedXbtcBridgeTvl },
});
