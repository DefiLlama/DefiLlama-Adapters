const { Program } = require("@project-serum/anchor");
const { PublicKey } = require("@solana/web3.js");
const { getConnection, getProvider, sumTokens2, } = require("../helper/solana");

const idl = require('./idl')

// MarginFi program and main group address
const MARGINFI_PROGRAM = 'MFv2hWf31Z9kbCa1snEPYctwafyhdvnV7FZnsebVacA';
const MARGINFI_MAIN_GROUP = '4qp6Fx6tnZkY5Wropq9wUYgtFxXKwE6viZxFHg3rdAG8';
const VALID_ASSET_TAGS = [0, 1, 2, 3]; 
const RECENT_WINDOW_SECONDS = 3600;
const RPC_CONCURRENCY = 10;

// Bank account header offsets after the 8-byte Anchor discriminator, unchanged between
// the 2026-07-23 and current on-chain account layouts.
const BANK_MINT_OFFSET = 8;
const BANK_GROUP_OFFSET = 41;
const BANK_LIABILITY_SHARE_VALUE_OFFSET = 96;
const BANK_LIQUIDITY_VAULT_OFFSET = 112;
const BANK_TOTAL_LIABILITY_SHARES_OFFSET = 256;
const BANK_ASSET_TAG_OFFSET = 785;

// SPL token account header offsets, also valid for Token-2022 accounts.
const TOKEN_ACCOUNT_MINT_OFFSET = 0;
const TOKEN_ACCOUNT_AMOUNT_OFFSET = 64;

const historicalCache = new Map();

const isRecent = (timestamp) =>
  !timestamp || Math.floor(Date.now() / 1000) - timestamp < RECENT_WINDOW_SECONDS;

const chunk = (items, size) => {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
};

const readI128LE = (buffer, offset) =>
  (buffer.readBigUInt64LE(offset + 8) << 64n) | buffer.readBigUInt64LE(offset);

const pubkeyAt = (buffer, offset) =>
  new PublicKey(buffer.subarray(offset, offset + 32)).toBase58();

async function getBlockTime(conn, slot) {
  for (let offset = 0; offset < 25; offset++) {
    const candidates = offset === 0 ? [slot] : [slot + offset, slot - offset];
    for (const candidate of candidates) {
      if (candidate < 0) continue;
      try {
        const res = await conn._rpcRequest('getBlockTime', [candidate]);
        if (res?.result != null) return res.result;
      } catch (e) { /* skipped slot, probe the neighbours */ }
    }
  }
  return null;
}

async function findSlotForTimestamp(conn, timestamp) {
  const latestSlot = await conn.getSlot();
  const latestTime = await getBlockTime(conn, latestSlot);
  if (latestTime == null) throw new Error('marginfi adapter: could not read Solana block time');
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

async function getHistoricalBanks(conn, slot) {
  const programId = new PublicKey(MARGINFI_PROGRAM);
  const bankAccounts = await conn.getProgramAccounts(programId, {
    filters: [{ memcmp: { offset: BANK_GROUP_OFFSET, bytes: MARGINFI_MAIN_GROUP } }],
    dataSlice: { offset: 0, length: 8 },
  });
  const banks = [];
  for (const batch of chunk(bankAccounts.map((b) => b.pubkey.toBase58()), RPC_CONCURRENCY)) {
    const results = await Promise.all(batch.map(async (address) => {
      const res = await conn._rpcRequest('getAccountInfo', [address, { encoding: 'base64', slot }]);
      const value = res?.result?.value;
      if (!value?.data) return null;
      const data = Buffer.from(value.data[0], 'base64');
      if (data.length <= BANK_ASSET_TAG_OFFSET) return null;
      if (pubkeyAt(data, BANK_GROUP_OFFSET) !== MARGINFI_MAIN_GROUP) return null;
      if (!VALID_ASSET_TAGS.includes(data[BANK_ASSET_TAG_OFFSET])) return null;
      return {
        mint: pubkeyAt(data, BANK_MINT_OFFSET),
        liquidityVault: pubkeyAt(data, BANK_LIQUIDITY_VAULT_OFFSET),
        liabilityShareValue: readI128LE(data, BANK_LIABILITY_SHARE_VALUE_OFFSET),
        totalLiabilityShares: readI128LE(data, BANK_TOTAL_LIABILITY_SHARES_OFFSET),
      };
    }));
    for (const bank of results) if (bank) banks.push(bank);
  }
  return banks;
}

async function getHistoricalVaultBalances(conn, slot, vaults) {
  const balances = [];
  for (const batch of chunk(vaults, RPC_CONCURRENCY)) {
    const results = await Promise.all(batch.map(async (vault) => {
      const res = await conn._rpcRequest('getAccountInfo', [vault, { encoding: 'base64', slot }]);
      const value = res?.result?.value;
      if (!value?.data) return null;
      const data = Buffer.from(value.data[0], 'base64');
      if (data.length < TOKEN_ACCOUNT_AMOUNT_OFFSET + 8) return null;
      return {
        mint: pubkeyAt(data, TOKEN_ACCOUNT_MINT_OFFSET),
        amount: data.readBigUInt64LE(TOKEN_ACCOUNT_AMOUNT_OFFSET),
      };
    }));
    for (const balance of results) if (balance) balances.push(balance);
  }
  return balances;
}

async function fetchHistoricalState(timestamp) {
  if (historicalCache.has(timestamp)) return historicalCache.get(timestamp);
  const promise = (async () => {
    const conn = getConnection();
    const slot = await findSlotForTimestamp(conn, timestamp);
    const banks = await getHistoricalBanks(conn, slot);
    const balances = await getHistoricalVaultBalances(conn, slot, banks.map((b) => b.liquidityVault));
    return { slot, banks, balances };
  })();
  historicalCache.set(timestamp, promise);
  promise.catch(() => historicalCache.delete(timestamp));
  return promise;
}

async function getBanks() {
  const provider = getProvider()
  const program = new Program(idl, MARGINFI_PROGRAM, provider)
  const allBanks = await program.account.bank.all()

  // Filter banks by main_group and config.assetTag
  return allBanks.filter(({ account: bank }) => {
    return bank.group.toString() === MARGINFI_MAIN_GROUP && VALID_ASSET_TAGS.includes(bank.config?.assetTag);
  });
}

async function tvl(api) {
  if (!isRecent(api.timestamp)) {
    const { balances } = await fetchHistoricalState(api.timestamp);
    for (const { mint, amount } of balances) api.add(mint, amount.toString());
    return;
  }

  const marginfiBanks = await getBanks()
  return sumTokens2({ tokenAccounts: marginfiBanks.map(i => i.account.liquidityVault.toString()) });
}

async function borrowed(api) {
  if (!isRecent(api.timestamp)) {
    const { banks } = await fetchHistoricalState(api.timestamp);
    for (const bank of banks) {
      // borrowed = totalLiabilityShares * liabilityShareValue, both I80F48 (value / 2^48)
      const amount = (bank.totalLiabilityShares * bank.liabilityShareValue) >> 96n;
      api.add(bank.mint, amount.toString());
    }
    return;
  }

  const marginfiBanks = await getBanks()
  marginfiBanks.forEach(({ account: bank }) => {
    // borrowed = totalLiabilityShares * liabilityShareValue, both I80F48 (value / 2^48)
    const shares = BigInt(bank.totalLiabilityShares.value.toString())
    const shareValue = BigInt(bank.liabilityShareValue.value.toString())
    const amount = (shares * shareValue) >> 96n
    api.add(bank.mint.toString(), Number(amount))
  })
}

module.exports = {
  timetravel: true,
  solana: { tvl, borrowed, },
}
