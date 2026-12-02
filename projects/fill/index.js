/**
 * DefiLlama TVL adapter for Fill (https://fill.run)
 *
 * Pool TVL: token reserve + quote reserve on each Fill DLMM pool.
 * Escrow TVL: ad escrow still locked (homepage "In escrow"), as USDC units.
 * Pool reserves may also be counted by the DLMM host. Escrow is not.
 *
 * Point-in-time. No historical backfill is invented.
 * Program: E9LYviVWVu5wk7FedgVU4bEphgXYnDf1Q5FXWx1ER7HX
 */

const { get } = require("../helper/http");

const ENDPOINT = "https://fill.run/api/defillama";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

async function tvl(api) {
  const body = await get(ENDPOINT);
  for (const pool of body?.tvl?.pools || []) {
    if (pool.tokenMint && pool.tokenAtoms && pool.tokenAtoms !== "0") api.add(pool.tokenMint, pool.tokenAtoms);
    if (pool.quoteMint && pool.quoteAtoms && pool.quoteAtoms !== "0") api.add(pool.quoteMint, pool.quoteAtoms);
  }
  const escrow = body?.tvl?.escrowUsdcAtoms;
  if (escrow && escrow !== "0") api.add(USDC, escrow);
}

module.exports = {
  timetravel: false,
  start: "2026-09-17",
  methodology:
    "TVL is token and quote reserves in Fill DLMM pools plus ad escrow still locked. Pool reserves may also appear in the DLMM host's TVL. Escrow does not. Values are current balances from https://fill.run/api/defillama.",
  solana: { tvl },
};
