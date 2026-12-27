const { trySumTokens } = require("../helper/chain/cardano");
const { getConfig } = require("../helper/cache");
const { get, post } = require("../helper/http");
const poolAddressesURL = "https://surflending.org/api/getPoolAddresses";

// --- minimal bech32 encoder (BIP173) ---
const CHARSET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const GENERATOR = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];

function polymod(values) {
  let chk = 1;
  for (const v of values) {
    const top = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) if ((top >>> i) & 1) chk ^= GENERATOR[i];
  }
  return chk >>> 0;
}

function hrpExpand(hrp) {
  const out = [];
  for (const c of hrp) out.push(c.charCodeAt(0) >>> 5);
  out.push(0);
  for (const c of hrp) out.push(c.charCodeAt(0) & 31);
  return out;
}

function toWords(bytes) {
  const words = [];
  let acc = 0, bits = 0;
  for (const b of bytes) {
    acc = (acc << 8) | b;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      words.push((acc >>> bits) & 31);
    }
  }
  if (bits > 0) words.push((acc << (5 - bits)) & 31);
  return words;
}

function bech32Encode(hrp, bytes) {
  const words = toWords(bytes);
  const mod = polymod([...hrpExpand(hrp), ...words, 0, 0, 0, 0, 0, 0]) ^ 1;
  const checksum = [];
  for (let i = 0; i < 6; i++) checksum.push((mod >>> (5 * (5 - i))) & 31);
  return hrp + "1" + [...words, ...checksum].map((w) => CHARSET[w]).join("");
}

// Build a Shelley bech32 address from { networkId, paymentCredential, stakingCredential }
function credentialsToAddress(addr) {
  if (typeof addr === "string") return addr;
  const { networkId, paymentCredential, stakingCredential } = addr;
  const isScript = (c) => c._tag === "ScriptHash";
  let type;
  if (stakingCredential) type = (isScript(paymentCredential) ? 1 : 0) | (isScript(stakingCredential) ? 2 : 0);
  else type = isScript(paymentCredential) ? 7 : 6;
  const header = (type << 4) | (networkId & 0xf);
  const bytes = [header, ...Buffer.from(paymentCredential.hash, "hex")];
  if (stakingCredential) bytes.push(...Buffer.from(stakingCredential.hash, "hex"));
  return bech32Encode(networkId === 1 ? "addr" : "addr_test", bytes);
}

async function tvl() {
  // surflending.org takes about a minute to answer and times out for hours at a stretch; the pool list rarely changes, so the last successful pull is used when it is down
  const { poolAddresses } = await getConfig("surf-lending", undefined, { fetcher: () => get(poolAddressesURL, { timeout: 150 * 1000 }) });
  if (!poolAddresses) throw new Error("Surf Lending: pool list unavailable and nothing cached yet");
  const owners = Object.values(poolAddresses).flatMap((entry) => [
    credentialsToAddress(entry.poolAddress),
    credentialsToAddress(entry.vaultUTxOsAddress),
  ]);
  return trySumTokens({ owners });
}

// Active pool NFTs from the Surf fee adapter. Refresh on market creation or retirement.
// Read principal from the Cardano pool datum, excluding reserves and accrued interest.
const markets = require("./markets.json");

async function borrowed(api) {
  const rows = await post("https://api.koios.rest/api/v1/address_utxos", {
    _addresses: markets.map(m => m.address),
    _extended: true,
  });
  for (const { unit, borrowed } of readBalances(rows)) {
    if (borrowed) api.add(unit, borrowed);
  }
}

function readBalances(rows) {
  return markets.map(({ poolId, address, nft, unit }) => {
    const matches = rows.filter(row => row.address === address &&
      row.asset_list?.some(a => a.policy_id + a.asset_name === nft && a.quantity === "1"));
    if (matches.length !== 1) throw new Error("Surf Lending: missing or duplicate pool " + poolId);
    const row = matches[0];
    const datum = row.inline_datum.value;
    const [ref, supply, debt, reserve, shares] = datum.fields;
    const [hash, index] = ref.fields;
    if (datum.constructor !== 0 || datum.fields.length !== 5 || ref.constructor !== 0 ||
        ref.fields.length !== 2 || hash.bytes + ":" + index.int !== poolId ||
        ![supply, debt, reserve, shares].every(x => Number.isSafeInteger(x.int) && x.int >= 0) ||
        debt.int > supply.int)
      throw new Error("Surf Lending: invalid pool datum " + poolId);

    // ADA pools carry an extra 2 ADA in the script output.
    const held = unit === "lovelace" ? BigInt(row.value) - 2000000n :
      BigInt(row.asset_list.find(a => a.policy_id + a.asset_name === unit)?.quantity ?? "0");
    if (held !== BigInt(supply.int) - BigInt(debt.int) + BigInt(reserve.int))
      throw new Error("Surf Lending: inconsistent pool balance " + poolId);
    return { poolId, unit, supplied: supply.int, borrowed: debt.int };
  });
}

module.exports = {
  timetravel: false,
  cardano: {
    tvl,
    borrowed,
  },
};
