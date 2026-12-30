const { post } = require("../helper/http");

const RPC = "https://n3seed1.ngd.network:10332";
const SWAPS = [
  "0x997ced5777a3f66485d66828bda3864b8c8bdf95", // FTWSwap (legacy.forthewin.network/swap)
  "0xe616c88476203581c9766e0f78278fa6de4d0fc5", // FTW Swap (swap.forthewin.network)
];

// pool tokens the coins api can price; bNEO is NeoBurger's 1:1 wrapped NEO
const PRICED = {
  "0xd2a4cff31913016155e38e474a2c06d08be276cf": null, // GAS
  "0x68b938cc42b6a2d54fb9040f5facf4290ebb8c5f": null, // fUSDTv2
  "0xd3a41b53888a733b549f5d4146e7a98d3285fa21": null, // fWETHv2
  "0x4548a3bcb3c2b5ce42bf0559b1cf2f1ec97a51d0": null, // fWBTCv2
  "0x48c40d4666f93408be1bef038b6722404d9a4c2a": { cg: "neo", decimals: 8 }, // bNEO
  "0xef4073a0f2b305a38ec4050e4d3d28bc40ea63f5": { cg: "neo", decimals: 0 }, // NEO
};

// script hashes come back base64 encoded, little endian
const toHash = (b64) => "0x" + Buffer.from(b64, "base64").reverse().toString("hex");
const toStr = (b64) => Buffer.from(b64, "base64").toString("utf8");

async function invoke(contract, method) {
  const { result } = await post(RPC, { jsonrpc: "2.0", id: 1, method: "invokefunction", params: [contract, method, []] });
  if (result.state !== "HALT") throw new Error(`${contract}.${method} failed: ${result.exception}`);
  return result.stack[0];
}

function add(api, token, amount) {
  const mapped = PRICED[token];
  if (mapped) api.addCGToken(mapped.cg, Number(amount) / 10 ** mapped.decimals);
  else api.add(token, amount);
}

async function tvl(api) {
  for (const swap of SWAPS) {
    const pairs = (await invoke(swap, "getPairs")).value;
    for (const pair of pairs) {
      const fields = Object.fromEntries(pair.value.map(({ key, value }) => [toStr(key.value), value]));
      const tokenA = toHash(fields.tokenA.value);
      const tokenB = toHash(fields.tokenB.value);
      const rA = BigInt(fields.amountA.value);
      const rB = BigInt(fields.amountB.value);
      const pA = tokenA in PRICED, pB = tokenB in PRICED;
      // a side without a price is valued as equal to the priced side
      if (pA && rA > 0n) add(api, tokenA, pB || rB === 0n ? rA : rA * 2n);
      if (pB && rB > 0n) add(api, tokenB, pA || rA === 0n ? rB : rB * 2n);
    }
  }
}

module.exports = {
  hallmarks: [],
  methodology: "Reserves of every FTW Swap pair on Neo N3, read on-chain from both FTW Swap contracts. Pairs with one unpriced token are valued at twice the priced side; pairs with no priced token are excluded.",
  misrepresentedTokens: true,
  timetravel: false,
  neo: {
    tvl
  }
};
