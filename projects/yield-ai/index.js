const ADDRESSES = require("../helper/coreAssets.json");
const { aQuery, function_view } = require("../helper/chain/aptos");
const { getStaticLookupCache } = require("../helper/cache");
const { PromisePool } = require("@supercharge/promise-pool");
const sdk = require('@defillama/sdk');
const pLimit = require("p-limit");
const { PublicKey } = require("@solana/web3.js");
const { getAssociatedTokenAddress, getConnection, getMultipleAccounts } = require("../helper/solana");

const VAULT =
  "0x333d1890e0aa3762bb256f5caeeb142431862628c63063801f44c152ef154700";

const ECHELON =
  "0xc6bc659f1649553c1a3fa05d9727433dc03843baac29473c817d06d39e7621ba";

const ECHELON_VAULT_RESOURCE = `${ECHELON}::lending::Vault`;

/** Decibel protocol vault (DLP). Its share token is posted by Yield AI safes as Echelon collateral. */
const DECIBEL =
  "0x50ead22afd6ffd9769e3b3d6e0e64a2a350d68e8b102c4e72e33d0b8cfdfdb06";
const DLP_VAULT =
  "0x06ad70a9a4f30349b489791e2f2bcf58363dad30e54a9d2d4095d6213d7a9bf9";
const DLP_SHARE =
  "0x119860710560b43277b7663ff587081d57f167e2c156de7d60c483028bf9b146";
const USDC = ADDRESSES.aptos.USDC_3;

const PAGE_SIZE = 50;
const RESOURCE_CONCURRENCY = 8;
const FULLNODE_CONCURRENCY = 8;

function unwrapVector(raw) {
  if (raw == null) return [];
  if (!Array.isArray(raw)) return [];
  if (raw.length === 1 && Array.isArray(raw[0])) return raw[0];
  return raw;
}

function normalizeAptosAddress(addr) {
  if (!addr || typeof addr !== "string") return null;
  const trimmed = addr.trim();
  const withPrefix = trimmed.startsWith("0x") ? trimmed : `0x${trimmed}`;
  return withPrefix.toLowerCase();
}

/** Aptos object addresses are often shortened on-chain; pad for stable pricing keys. */
function padAptosAddress(addr) {
  const normalized = normalizeAptosAddress(addr);
  if (!normalized) return null;
  const hex = normalized.slice(2);
  if (!/^[0-9a-f]+$/.test(hex)) return normalized;
  return `0x${hex.padStart(64, "0")}`;
}

function normalizeObjectAddress(obj) {
  if (typeof obj === "string") return normalizeAptosAddress(obj);
  return normalizeAptosAddress(obj?.inner);
}

/**
 * Cap all fullnode reads together. The SDK already retries transient errors (429, 5xx, timeouts);
 * a rate limit that outlasts those retries fails the run instead of stalling it into a timeout.
 * Resources are read one type at a time: listing an account's resources needs the statekeys index,
 * which some nodes in the rotation lack.
 */
function createFullnodeReader() {
  const limit = pLimit(FULLNODE_CONCURRENCY);
  let reads = 0;
  const read = (fn) => limit(() => {
    reads++;
    return fn();
  });
  return {
    view: (options) => read(() => function_view(options)),
    // null when the account does not hold the resource
    resource: (account, type) => read(() => sdk.chains.aptos.getResource({ chain: "aptos", account, type })),
    query: (path) => read(() => aQuery(path, "aptos")),
    get reads() { return reads; },
  };
}

function unwrapScalar(res) {
  return Array.isArray(res) ? res[0] : res;
}

/**
 * DLP shares have no price feed, so they are counted as the USDC they redeem for, at the vault's
 * own on-chain NAV. Both views return 6-decimal base units, the same as USDC, so
 * usdc = shares * net_asset_value / num_shares needs no decimal adjustment.
 */
async function getDlpNav(reader) {
  // Read both views at one ledger version, so NAV and share count describe the same vault
  // state even if a contribution or redemption lands between the two calls.
  const { ledger_version: ledgerVersion } = await reader.query("/v1");
  const viewAt = (fn) =>
    reader.view({
      functionStr: `${DECIBEL}::vault::${fn}`,
      args: [DLP_VAULT],
      ledgerVersion,
      chain: "aptos",
    });
  const nav = await viewAt("get_vault_net_asset_value");
  const shares = await viewAt("get_vault_num_shares");
  return { nav: BigInt(unwrapScalar(nav)), shares: BigInt(unwrapScalar(shares)) };
}

/** Per-run DLP pricer: the NAV is read once per run, never reused across runs. */
function createDlpAdder(api, reader) {
  let navPromise;
  return async (sharesRaw) => {
    if (!navPromise) navPromise = getDlpNav(reader);
    const { nav, shares } = await navPromise;
    if (shares === 0n) return;
    const usdc = (BigInt(sharesRaw) * nav) / shares;
    if (usdc > 0n) api.add(USDC, usdc.toString());
  };
}

function toIntegerString(v) {
  if (v == null) return null;
  if (typeof v === "bigint") return v.toString();
  if (typeof v === "number") {
    if (!Number.isFinite(v)) return null;
    return BigInt(Math.trunc(v)).toString();
  }
  const s = String(v).trim();
  if (!s) return null;
  const intPart = s.split(".")[0].split("e")[0].split("E")[0];
  if (!/^-?\d+$/.test(intPart)) return null;
  return intPart;
}

/**
 * @returns {{ safeAddresses: string[] }}
 */
async function fetchRegisteredSafes(reader) {
  const totalRaw = await reader.view({
    functionStr: `${VAULT}::vault::get_total_safes`,
    chain: "aptos",
  });
  const total = Math.max(0, Number(totalRaw) || 0);

  const safeOut = [];
  for (let start = 0; start < total; start += PAGE_SIZE) {
    const limit = Math.min(PAGE_SIZE, total - start);
    const pageRaw = await reader.view({
      // exists is object::object_exists<VaultPosition>: a registry entry can outlive its object
      functionStr: `${VAULT}::vault::get_safes_range_info`,
      args: [String(start), String(limit)],
      chain: "aptos",
    });
    for (const info of unwrapVector(pageRaw)) {
      if (info?.exists !== true) continue;
      // The view returns some safes without leading zeros; pad them so each safe is counted once.
      const s = padAptosAddress(info.safe_address);
      if (s) safeOut.push(s);
    }
  }

  return { safeAddresses: [...new Set(safeOut)] };
}

/**
 * Echelon collateral is stored as market shares. Shares are summed per market across safes and
 * converted with one shares_to_coins view per market, instead of one account_coins view per position.
 */
async function sumEchelonSafePositions(api, safeAddresses, addDlpAsUsdc, reader, marketAssets) {
  const sharesByMarket = new Map();
  let adds = 0;

  await PromisePool.withConcurrency(RESOURCE_CONCURRENCY)
    .for(safeAddresses)
    .handleError((e) => { throw e; }) // a failed read must fail the run, not drop the safe's TVL
    .process(async (safe) => {
      const vault = await reader.resource(safe, ECHELON_VAULT_RESOURCE);
      if (vault == null) return;
      if (typeof vault !== "object") throw new Error(`Invalid Echelon resource for safe ${safe}`);

      for (const collateral of vault.collaterals?.data || []) {
        const market = padAptosAddress(normalizeObjectAddress(collateral?.key));
        const shares = toIntegerString(collateral?.value);
        if (!market || !shares || shares === "0") continue;
        adds += 1;
        sharesByMarket.set(market, (sharesByMarket.get(market) || 0n) + BigInt(shares));
      }
    });

  const totalsByAsset = new Map();
  for (const [market, shares] of sharesByMarket) {
    const coins = await reader.view({
      functionStr: `${ECHELON}::lending::shares_to_coins`,
      args: [market, shares.toString()],
      chain: "aptos",
    });
    const amount = toIntegerString(coins);
    if (!amount || amount === "0") continue;

    // a market's asset is fixed at creation, so it is fetched once per market and cached
    const asset = await marketAssets.get(market, async () => padAptosAddress(normalizeObjectAddress(await reader.view({
      functionStr: `${ECHELON}::lending::market_asset_metadata`,
      args: [market],
      chain: "aptos",
    }))));
    if (!asset) continue;

    totalsByAsset.set(asset, (totalsByAsset.get(asset) || 0n) + BigInt(amount));
    if (asset === DLP_SHARE) await addDlpAsUsdc(amount);
    else api.add(asset, amount);
  }

  return { adds, totalsByAsset };
}

async function tvl(api) {
  const reader = createFullnodeReader();
  const { safeAddresses } = await fetchRegisteredSafes(reader);
  if (!safeAddresses.length) return;
  const addDlpAsUsdc = createDlpAdder(api, reader);
  const marketAssets = await getStaticLookupCache("yield-ai", api.chain);
  let echelon;
  try {
    echelon = await sumEchelonSafePositions(api, safeAddresses, addDlpAsUsdc, reader, marketAssets);
  } finally {
    await marketAssets.save();
  }

  sdk.log(
    `Yield AI TVL: safes=${safeAddresses.length} | ` +
      `Echelon=${echelon.adds} cells/${echelon.totalsByAsset.size} assets | Fullnode=${reader.reads} reads`
  );
}

/** Solana Safe program: every owner has one Safe, a PDA that holds its tokens in associated token accounts. */
const SOLANA_SAFE_PROGRAM = "yie1Jjq6y3rjsiGkgMYnwTveSgpSrSh4n41JHRNyBih";
// sha256("account:<Name>")[0..8]
const SAFE_DISCRIMINATOR = Buffer.from([211, 8, 232, 43, 2, 152, 117, 119]);
const MARKET_DISCRIMINATOR = Buffer.from([219, 190, 213, 55, 0, 227, 198, 154]);
const EXPONENT_POSITION_DISCRIMINATOR = Buffer.from([238, 237, 72, 181, 244, 97, 71, 40]);

const readKey = (data, offset) => new PublicKey(data.subarray(offset, offset + 32)).toBase58();

async function solanaTvl(api) {
  // Safes, the market registry and the Exponent positions are all accounts of the Safe program
  const accounts = await getConnection().getProgramAccounts(new PublicKey(SOLANA_SAFE_PROGRAM));
  const byType = (discriminator) => accounts.filter(({ account }) => account.data.subarray(0, 8).equals(discriminator));

  const safes = byType(SAFE_DISCRIMINATOR).map(({ pubkey }) => pubkey.toBase58());
  const markets = byType(MARKET_DISCRIMINATOR).map(({ account: { data } }) => ({
    receiptMint: readKey(data, 77),
    receiptTokenProgram: readKey(data, 109),
  }));

  // Balances are read from every Safe for every market's receipt token, not from the registry's
  // position accounts: deposits made before the registry existed have no position account.
  const holdings = new Map();
  const addHolding = (mint, safe, tokenProgram) => {
    const tokenAccount = getAssociatedTokenAddress(mint, safe, tokenProgram);
    if (!holdings.has(tokenAccount)) holdings.set(tokenAccount, mint);
  };
  for (const safe of safes) {
    addHolding(ADDRESSES.solana.USDC, safe);
    for (const { receiptMint, receiptTokenProgram } of markets) addHolding(receiptMint, safe, receiptTokenProgram);
  }
  // ExponentPosition: safe @8, core vault @40, PT mint @72, base token mint @104
  for (const { account: { data } } of byType(EXPONENT_POSITION_DISCRIMINATOR)) {
    addHolding(readKey(data, 72), readKey(data, 8));
    addHolding(readKey(data, 104), readKey(data, 8));
  }

  const tokenAccounts = [...holdings.keys()];
  const tokenInfos = await getMultipleAccounts(tokenAccounts);
  tokenAccounts.forEach((tokenAccount, i) => {
    // no account: the Safe never held this token
    if (tokenInfos[i]) api.add(holdings.get(tokenAccount), tokenInfos[i].data.readBigUInt64LE(64).toString());
  });
}

module.exports = {
  timetravel: false,
  isHeavyProtocol: true,
  doublecounted: true,
  aptos: { tvl },
  solana: { tvl: solanaTvl },
  methodology: "On Aptos, counts Echelon supply positions held by Yield AI safes. Tokens lying idle in a safe are not counted. Decibel DLP vault shares posted as Echelon collateral are counted as USDC at the vault's on-chain net asset value per share. On Solana, counts the tokens held by every Yield AI Safe: idle USDC, Kamino vault shares, Jupiter Earn tokens and Exponent principal tokens (PT). Echelon, Decibel, Kamino, Jupiter and Exponent are also tracked as separate protocols (doublecounted: true).",
};
