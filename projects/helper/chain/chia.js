const { createHash } = require("crypto");
const { post } = require("../http");

// public Chia full node RPC
const CHIA_NODE = "https://api.coinset.org";
const CHUNK = 500; // coin ids per node request
const MAX_HOPS = 50; // spends followed per coin

const hex = (s) => (s.startsWith("0x") ? s : "0x" + s);

// coin id = sha256(parent id + puzzle hash + amount), the amount as a minimal big-endian signed integer
function coinId({ parent_coin_info, puzzle_hash, amount }) {
  let amountHex = BigInt(amount).toString(16);
  if (amountHex.length % 2) amountHex = "0" + amountHex;
  if (parseInt(amountHex.slice(0, 2), 16) >= 0x80) amountHex = "00" + amountHex;
  if (BigInt(amount) === 0n) amountHex = "";
  const bytes = Buffer.from(parent_coin_info.slice(2) + puzzle_hash.slice(2) + amountHex, "hex");
  return "0x" + createHash("sha256").update(bytes).digest("hex");
}

async function getCoinRecords(method, key, ids) {
  const records = [];
  for (let i = 0; i < ids.length; i += CHUNK) {
    const res = await post(`${CHIA_NODE}/${method}`, { [key]: ids.slice(i, i + CHUNK), include_spent_coins: true });
    if (!Array.isArray(res?.coin_records)) throw new Error(`Chia node ${method} returned no coin records`);
    records.push(...res.coin_records);
  }
  return records;
}

/**
 * Current amount of coins that are re-created on every spend (vaults, singletons, treasury coins).
 * `coins` is a list of { id, ignorePuzzleHash? } where `id` is the last known coin id. If that coin is already spent
 * (the id came from a cache and the coin moved since) its children are followed until the unspent one is found.
 * `ignorePuzzleHash` marks children that are payouts, not the successor.
 * Returns { [id]: amount } in the coin's base unit. A coin whose successor cannot be told apart is left out.
 */
async function getLatestCoinAmounts(coins) {
  const amounts = {};
  let pending = {}; // spent coin id -> { coin, puzzleHash }
  const coinById = {};
  coins.forEach((coin) => (coinById[hex(coin.id)] = coin));

  const records = await getCoinRecords("get_coin_records_by_names", "names", Object.keys(coinById));
  for (const record of records) {
    const id = coinId(record.coin);
    const coin = coinById[id];
    if (!coin) continue;
    if (record.spent) pending[id] = { coin, puzzleHash: record.coin.puzzle_hash };
    else amounts[coin.id] = record.coin.amount;
  }

  for (let hop = 0; hop < MAX_HOPS && Object.keys(pending).length; hop++) {
    const children = await getCoinRecords("get_coin_records_by_parent_ids", "parent_ids", Object.keys(pending));
    const next = {};
    for (const [parentId, { coin, puzzleHash }] of Object.entries(pending)) {
      let candidates = children.filter((c) => c.coin.parent_coin_info === parentId);
      if (coin.ignorePuzzleHash) candidates = candidates.filter((c) => c.coin.puzzle_hash !== hex(coin.ignorePuzzleHash));
      // several children: the successor is the one that kept the parent's puzzle
      if (candidates.length > 1) candidates = candidates.filter((c) => c.coin.puzzle_hash === puzzleHash);
      if (candidates.length > 1) continue; // cannot tell which child is the successor
      if (!candidates.length) amounts[coin.id] = 0; // spent with no successor: the coin was closed
      else if (candidates[0].spent) next[coinId(candidates[0].coin)] = { coin, puzzleHash: candidates[0].coin.puzzle_hash };
      else amounts[coin.id] = candidates[0].coin.amount;
    }
    pending = next;
  }
  return amounts;
}

module.exports = {
  coinId,
  getCoinRecords,
  getLatestCoinAmounts,
};
