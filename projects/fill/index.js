const crypto = require("crypto");
const { PublicKey } = require("@solana/web3.js");
const bs58 = require("bs58").default || require("bs58");
const { getConnection, sumTokens2 } = require("../helper/solana");

const FILL_PROGRAM = new PublicKey("E9LYviVWVu5wk7FedgVU4bEphgXYnDf1Q5FXWx1ER7HX");
// Meteora DLMM Pro, the pool program Fill launches seed
const DLMM_PROGRAM = new PublicKey("dPro1D5wiqnGMH8vMDG23jh35btTHoWdyqXjqkqxe8n");
const LAUNCH_DISCRIMINATOR = crypto.createHash("sha256").update("account:Launch").digest().subarray(0, 8);

function deriveReserve(mint, pool) {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("reserve"), mint.toBuffer(), pool.toBuffer()],
    DLMM_PROGRAM,
  )[0];
}

async function tvl(api) {
  const rows = await getConnection().getProgramAccounts(FILL_PROGRAM, {
    filters: [{ memcmp: { offset: 0, bytes: bs58.encode(LAUNCH_DISCRIMINATOR) } }],
  });
  if (!rows.length) throw new Error("fill: no Launch accounts found");
  const tokenAccounts = [];
  for (const { account } of rows) {
    const data = Buffer.from(account.data);
    const pool = new PublicKey(data.subarray(162, 194));
    if (pool.equals(PublicKey.default)) continue;
    const quoteMint = new PublicKey(data.subarray(290, 322));
    tokenAccounts.push(deriveReserve(quoteMint, pool).toBase58());
  }
  return sumTokens2({ api, tokenAccounts });
}

module.exports = {
  methodology:
    "TVL is the quote-side (e.g. SOL) reserve of each Fill launch's Meteora DLMM Pro pool, read from the pool's reserve token account. Launched tokens are not counted. Ad escrow is tracked in an off-chain ledger over a pooled wallet and is not counted.",
  start: "2026-09-17",
  solana: { tvl },
};
