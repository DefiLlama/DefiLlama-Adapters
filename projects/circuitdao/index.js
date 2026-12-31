const sdk = require("@defillama/sdk");
const { configPost } = require("../helper/cache");
const { getLatestCoinAmounts } = require("../helper/chain/chia");

// /protocol/stats (the aggregate this adapter used to read) has answered 503 since 2026-11-23.
// /vaults lists every collateral vault: `name` is the coin id of the vault's current coin and `collateral` its XCH in mojos.
const VAULTS_API = "https://api.circuitdao.com/vaults";
const MOJOS_PER_XCH = 1e12;

/**
 * TVL: total XCH locked in Circuit collateral vaults, in mojos (1 XCH = 1e12 mojos).
 * The vault list comes from the Circuit API (the last good copy is served from the cache when the API is down),
 * the amounts come from the chain, so a stale list still gives current balances.
 */
async function tvl(api) {
  const vaults = await configPost("circuitdao/vaults", VAULTS_API, {});
  if (!Array.isArray(vaults) || vaults.length === 0)
    throw new Error("CircuitDAO vaults API returned an empty or invalid list");

  let onChain = {};
  try {
    // a coin paid straight to the owner's own puzzle is a withdrawal, not the next vault coin
    onChain = await getLatestCoinAmounts(vaults.map((vault) => ({ id: vault.name, ignorePuzzleHash: vault.inner_puzzle_hash })));
  } catch (e) {
    sdk.log("circuitdao: chain lookup failed, using the collateral from the vault list:", e.message);
  }

  let collateral = 0;
  for (const vault of vaults) {
    const amount = onChain[vault.name] ?? vault?.collateral;
    if (amount == null) throw new Error(`CircuitDAO vault ${vault?.name} has no collateral field`);
    collateral += Number(amount);
  }
  api.addCGToken("chia", collateral / MOJOS_PER_XCH);
}

module.exports = {
  timetravel: false,
  chia: {
    tvl,
  },
};
