/**
 * DefiLlama treasury adapter for Circuit protocol.
 *
 * Place this file at projects/treasury/circuitdao.js in the DefiLlama/DefiLlama-Adapters repo.
 * Also add `treasury: "circuitdao.js"` to the Circuit entry in
 * defillama-server/defi/src/protocols/data5.ts.
 *
 * The protocol treasury holds BYC (Circuit's USD-pegged stablecoin). Its balance is tracked
 * on-chain and exposed via the Circuit stats API as `treasury_balance` in mBYC (1 BYC = 1000 mBYC = 1 USD).
 *
 * The values reported here can be independently verified by running the Circuit block scanner:
 * https://github.com/circuitdao/circuit-analytics
 */

const sdk = require("@defillama/sdk");
const { configPost } = require("../helper/cache");
const { getLatestCoinAmounts } = require("../helper/chain/chia");

// /protocol/stats (the time series this used to read) answers 503 or an empty series since 2026-11-23,
// /protocol/state is the live protocol state: `treasury_coins` lists the BYC coins that make up the treasury,
// `name` being the coin id of each one's current coin and `amount` its balance in mBYC
const STATE_API = "https://api.circuitdao.com/protocol/state";
const MCAT = 1000; // 1 BYC = 1000 mBYC = 1 USD

async function tvl(api) {
  // the coin list is cached on every successful pull and the last good copy is served when the API is down,
  // the amounts come from the chain, so a stale list still gives the current balance
  const state = await configPost("circuitdao/state", STATE_API, {});
  const coins = state?.treasury_coins;
  if (!Array.isArray(coins) || coins.length === 0)
    throw new Error("Circuit state API missing `treasury_coins`");

  let onChain = {};
  try {
    onChain = await getLatestCoinAmounts(coins.map((coin) => ({ id: coin.name })));
  } catch (e) {
    sdk.log("circuitdao treasury: chain lookup failed, using the amounts from the state API:", e.message);
  }

  let balance = 0;
  for (const coin of coins) {
    const amount = onChain[coin.name] ?? coin.amount;
    if (amount == null) throw new Error(`Circuit treasury coin ${coin.name} has no amount`);
    balance += Number(amount);
  }

  // BYC is pegged 1:1 to USD, so BYC amount = USD value
  api.addUSDValue(balance / MCAT);
}

module.exports = {
  timetravel: false,
  chia: { 
    tvl: () => ({}),
    ownTokens: tvl,
  },
};
