const { callSoroban } = require("../helper/chain/stellar");
const { queryContract } = require("../helper/chain/cosmos");
const { call } = require("../helper/chain/starknet");

// ============================================================
// Stellar — Soroban TVL Logger (get_active_tvl)
// Queries the on-chain Logger contract via Soroban RPC simulation.
// The contract returns active vault liquidity denominated in USD
// with 7 decimal places.
// ============================================================

const STELLAR_CONTRACT = "CDVVH3KWXWLVUO5OLLBBZSCZICV46PDKYA2G2HYBTWH4A6EJWTBRIXRK";

async function stellarTvl(api) {
  const activeTvl = await callSoroban(STELLAR_CONTRACT, "get_active_tvl");

  const stellarValue = Number(activeTvl) / 1e7;
  if (!Number.isFinite(stellarValue) || stellarValue <= 0) throw new Error("Stellar TVL is invalid");

  api.addCGToken("usd-coin", stellarValue);
  return api.getBalances();
}

// ============================================================
// ZigChain — CosmWasm TVL Logger (active_tvl)
// Queries the on-chain Logger contract via LCD REST endpoint.
// The contract returns active liquidity in DeFa zigchain contracts denominated in USD
// with 6 decimal places.
// ============================================================

const ZIGCHAIN_TVL_CONTRACT = "zig19pp9rxhqktgpf2yqkwwx6yekmgvnu3hvj0c4e5rlpw88l0shh3qs9qcdyg";

async function zigchainTvl(api) {
  const activeTvl = await queryContract({
    contract: ZIGCHAIN_TVL_CONTRACT,
    chain: "zigchain",
    data: { active_tvl: {} },
  });

  const zigValue = Number(activeTvl) / 1e6;
  if (!Number.isFinite(zigValue) || zigValue <= 0) throw new Error("ZigChain TVL is invalid");

  api.addCGToken("usd-coin", zigValue);
  return api.getBalances();
}

// ============================================================
// Starknet — Cairo TVL Loggers (get_active_tvl)
// Queries the on-chain Logger contracts via Starknet RPC.
// The contracts return active liquidity in DeFa starknet contracts denominated in
// USD with 6 decimal places.
// ============================================================

// TVL loggers (get_active_tvl, get_tvl_snapshot). Same contract class, one per
// product line, each reporting active liquidity in USD with 6 decimals:
//   [0] invoice-backed credit pools
//   [1] STRK-20 privacy stack
const STARKNET_TVL_CONTRACTS = [
  "0x0595a45952ef488d49342cd4fdf062482ab51c0718fcd8c11ff6614034b0939d",
  "0x07ed00c528379652e6790d1b9fa2b65ee1e0004dfdfd9d6b90fb2937f9e5fc9b",
];

const getActiveTvlAbi = {
  name: "get_active_tvl",
  type: "function",
  inputs: [],
  outputs: [{ type: "core::integer::u128" }],
  state_mutability: "view",
};

async function starknetTvl(api) {
  const results = await Promise.all(
    STARKNET_TVL_CONTRACTS.map((target) => call({ target, abi: getActiveTvlAbi }))
  );

  let starknetValue = 0;
  results.forEach((activeTvl, i) => {
    const value = Number(activeTvl) / 1e6;
    if (!Number.isFinite(value) || value <= 0)
      throw new Error(`Starknet TVL is invalid for ${STARKNET_TVL_CONTRACTS[i]}`);
    starknetValue += value;
  });

  api.addCGToken("usd-coin", starknetValue);
  return api.getBalances();
}

// ============================================================
// Export
// ============================================================

module.exports = {
  timetravel: false,
  misrepresentedTokens: true,
  methodology:
    "TVL is the total active liquidity across invoice-backed pools, reported by on-chain Logger contracts on Stellar (Soroban), ZigChain (CosmWasm), and Starknet (Cairo).",
  stellar: { tvl: stellarTvl },
  zigchain: { tvl: zigchainTvl },
  starknet: { tvl: starknetTvl },
};
