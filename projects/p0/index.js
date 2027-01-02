const axios = require('axios');
const { PublicKey } = require('@solana/web3.js');
const { getConnection } = require('../helper/solana');

// P0 public API (p0-monitor). Override the host via P0_PUBLIC_API_BASE if needed.
const BASE_URL = process.env.P0_PUBLIC_API_BASE || 'https://api.0.xyz';
const METRICS_ENDPOINT = `${BASE_URL}/v0/bankMetrics`;

const MARGINFI_PROGRAM_ID = 'MFv2hWf31Z9kbCa1snEPYctwafyhdvnV7FZnsebVacA';
const P0_GROUP = '4qp6Fx6tnZkY5Wropq9wUYgtFxXKwE6viZxFHg3rdAG8';
const RECENT_WINDOW_SECONDS = 3600;
const RPC_CONCURRENCY = 10;

const historicalCache = new Map();

async function fetchMetrics() {
  const { data } = await axios.get(METRICS_ENDPOINT, { timeout: 30000 });
  if (!data || !Array.isArray(data.banks)) {
    throw new Error('p0 adapter: unexpected /v0/bankMetrics response shape');
  }
  return data;
}

function addSide(api, banks, nativeField) {
  for (const b of banks) {
    if (!b.priced || !b.mint) continue;
    // Whole base units only; skip anything that isn't a clean integer string.
    const baseUnits = String(b[nativeField] ?? '').split('.')[0];
    if (/^\d+$/.test(baseUnits) && baseUnits !== '0') api.add(b.mint, baseUnits);
  }
}

function isRecent(timestamp) {
  return !timestamp || Math.floor(Date.now() / 1000) - timestamp < RECENT_WINDOW_SECONDS;
}

function chunk(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function readU128LE(buffer, offset) {
  return (buffer.readBigUInt64LE(offset + 8) << 64n) | buffer.readBigUInt64LE(offset);
}

// Bank account header fields (after the 8-byte Anchor discriminator):
// mint 8..40, group 41..73, assetShareValue 80..96, liabilityShareValue 96..112,
// totalLiabilityShares 256..272, totalAssetShares 272..288.
function decodeBank(data) {
  return {
    mint: new PublicKey(data.subarray(8, 40)).toBase58(),
    group: new PublicKey(data.subarray(41, 73)).toBase58(),
    assetShareValue: readU128LE(data, 80),
    liabilityShareValue: readU128LE(data, 96),
    totalLiabilityShares: readU128LE(data, 256),
    totalAssetShares: readU128LE(data, 272),
  };
}

async function getBlockTime(conn, slot) {
  for (let offset = 0; offset < 25; offset++) {
    const candidates = offset === 0 ? [slot] : [slot + offset, slot - offset];
    for (const candidate of candidates) {
      if (candidate < 0) continue;
      try {
        const res = await conn._rpcRequest('getBlockTime', [candidate]);
        if (res?.result != null) return res.result;
      } catch (e) { /* slot skipped or block time unavailable, probe the neighbors */ }
    }
  }
  return null;
}

async function findSlotForTimestamp(conn, timestamp) {
  const latestSlot = await conn.getSlot();
  const latestTime = await getBlockTime(conn, latestSlot);
  if (latestTime == null) throw new Error('p0 adapter: could not read Solana block time');
  if (timestamp >= latestTime) return latestSlot;
  // Solana produces fewer than 5 slots per second; 5x keeps the lower bound before the target slot.
  let lo = Math.max(0, latestSlot - (latestTime - timestamp) * 5);
  let hi = latestSlot;
  while (hi - lo > 100) {
    const mid = Math.floor((lo + hi) / 2);
    const blockTime = await getBlockTime(conn, mid);
    if (blockTime == null) {
      lo = mid + 100;
      continue;
    }
    if (blockTime <= timestamp) lo = mid;
    else hi = mid;
  }
  return hi;
}

async function fetchHistoricalBanks(timestamp) {
  if (historicalCache.has(timestamp)) return historicalCache.get(timestamp);
  const promise = (async () => {
    const conn = getConnection();
    const slot = await findSlotForTimestamp(conn, timestamp);
    const programId = new PublicKey(MARGINFI_PROGRAM_ID);
    const bankAccounts = await conn.getProgramAccounts(programId, {
      filters: [{ memcmp: { offset: 41, bytes: P0_GROUP } }],
      dataSlice: { offset: 0, length: 8 },
    });
    const decoded = [];
    for (const batch of chunk(bankAccounts.map((b) => b.pubkey.toBase58()), RPC_CONCURRENCY)) {
      const results = await Promise.all(batch.map(async (address) => {
        const res = await conn._rpcRequest('getAccountInfo', [address, { encoding: 'base64', slot }]);
        const value = res?.result?.value;
        if (!value) return null;
        return decodeBank(Buffer.from(value.data[0], 'base64'));
      }));
      for (const bank of results) {
        if (bank) decoded.push(bank);
      }
    }
    return decoded;
  })();
  historicalCache.set(timestamp, promise);
  promise.catch(() => historicalCache.delete(timestamp));
  return promise;
}

async function addHistoricalSide(api, side) {
  const banks = await fetchHistoricalBanks(api.timestamp);
  const totals = {};
  for (const bank of banks) {
    if (bank.group !== P0_GROUP) continue;
    const shares = side === 'deposits' ? bank.totalAssetShares : bank.totalLiabilityShares;
    const shareValue = side === 'deposits' ? bank.assetShareValue : bank.liabilityShareValue;
    const amount = (shareValue * shares) >> 96n;
    if (amount <= 0n) continue;
    totals[bank.mint] = (totals[bank.mint] ?? 0n) + amount;
  }
  for (const [mint, amount] of Object.entries(totals)) {
    api.add(mint, amount.toString());
  }
}

async function tvl(api) {
  if (!isRecent(api.timestamp)) return addHistoricalSide(api, 'deposits');
  const { banks } = await fetchMetrics();
  addSide(api, banks, 'totalDepositsNative');
}

async function borrowed(api) {
  if (!isRecent(api.timestamp)) return addHistoricalSide(api, 'borrows');
  const { banks } = await fetchMetrics();
  addSide(api, banks, 'totalBorrowsNative');
}

module.exports = {
  doublecounted: true,
  timetravel: true,
  methodology:
    'TVL is the sum of all deposited funds across every P0 bank. Active Loans is the sum of all outstanding borrows. All banks are reported per underlying mint; recent data comes from the P0 public API (/v0/bankMetrics) and historical days are read from the MarginFi program bank accounts at the slot for that day.',
  solana: {
    tvl,
    borrowed,
  },
};
