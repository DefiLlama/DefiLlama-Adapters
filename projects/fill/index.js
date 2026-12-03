/**
 * DefiLlama TVL adapter for Fill (https://fill.run)
 *
 * Pool TVL is the token reserve and quote reserve of each Fill DLMM pool,
 * read from those Solana token accounts. DefiLlama prices the mints it knows.
 * Unpriced token reserves stay in the balance map and do not get an invented price.
 *
 * Ad escrow (homepage "In escrow") is a Postgres leftover against a pooled
 * wallet, not a dedicated token account, so it is not included.
 *
 * Program: E9LYviVWVu5wk7FedgVU4bEphgXYnDf1Q5FXWx1ER7HX
 */

const crypto = require("crypto");
const { PublicKey } = require("@solana/web3.js");
const bs58mod = require("bs58");
const { getConnection, sumTokens2 } = require("../helper/solana");

const encode58 = bs58mod.encode || bs58mod.default.encode;

const FILL_PROGRAM = new PublicKey("E9LYviVWVu5wk7FedgVU4bEphgXYnDf1Q5FXWx1ER7HX");
const DLMM_PROGRAM = new PublicKey("dPro1D5wiqnGMH8vMDG23jh35btTHoWdyqXjqkqxe8n");
const KNOWN_POOLS = [
  {
    mint: "DsAXss9yidGKShR8jopVAzDd4U6wVRKRbHi1qmLwWN8v",
    pool: "FEbrEdyCoBjwMQtzCmqS4CYUixcb5o9c6RfbKzTqx9Do",
    quoteMint: "So11111111111111111111111111111111111111112",
  },
];
const HIDDEN_MINTS = new Set(
  [
    "hgmHgEHBXTpMmwE2jzA6CFEEx8n829jT988TiVbyLDK",
    "6Ve6QaVQAp9YzgLRUr1EWkDBRGyJWAoFr8vqBhYSvLM1",
    "BM5Zy9pnXjjrMA7RwpQGNyozRbiLxWtP1biWbqRNKb2T",
  ].map((mint) => mint.toLowerCase()),
);

function launchDiscriminator() {
  return crypto.createHash("sha256").update("account:Launch").digest().subarray(0, 8);
}

function deriveReserve(mint, pool) {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("reserve"), new PublicKey(mint).toBuffer(), new PublicKey(pool).toBuffer()],
    DLMM_PROGRAM,
  )[0];
}

function decodeLaunch(data) {
  if (!data || data.length < 323) return null;
  const disc = launchDiscriminator();
  if (!data.subarray(0, 8).equals(disc)) return null;
  const mint = new PublicKey(data.subarray(8, 40)).toBase58();
  const pool = new PublicKey(data.subarray(162, 194)).toBase58();
  const quoteMint = new PublicKey(data.subarray(290, 322)).toBase58();
  if (!pool || pool === PublicKey.default.toBase58()) return null;
  if (HIDDEN_MINTS.has(mint.toLowerCase())) return null;
  return { mint, pool, quoteMint };
}

async function discoverPools(connection) {
  try {
    const rows = await connection.getProgramAccounts(FILL_PROGRAM, {
      commitment: "confirmed",
      filters: [{ memcmp: { offset: 0, bytes: encode58(launchDiscriminator()) } }],
    });
    const pools = [];
    for (const row of rows) {
      const launch = decodeLaunch(Buffer.from(row.account.data));
      if (launch) pools.push(launch);
    }
    if (pools.length) return pools;
  } catch (err) {
    console.log("fill: program scan failed, using known pools", err?.message || err);
  }
  return KNOWN_POOLS;
}

async function tvl(api) {
  const connection = getConnection();
  const pools = await discoverPools(connection);
  const tokenAccounts = [];
  for (const pool of pools) {
    tokenAccounts.push(deriveReserve(pool.mint, pool.pool).toBase58());
    tokenAccounts.push(deriveReserve(pool.quoteMint, pool.pool).toBase58());
  }
  if (!tokenAccounts.length) return;
  await sumTokens2({ api, tokenAccounts });
}

module.exports = {
  timetravel: false,
  start: "2026-09-17",
  methodology:
    "TVL is the token and quote reserves of Fill DLMM pools, read from the reserve token accounts. DefiLlama prices quoted assets such as SOL. Token reserves with no price are not given an invented price. Ad escrow is a ledger leftover in a pooled wallet, not a separate token account, so it is not counted.",
  solana: { tvl },
};
