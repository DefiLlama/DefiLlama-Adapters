const { PublicKey } = require("@solana/web3.js");
const { getConnection, getAssociatedTokenAddress, getMultipleAccounts } = require("../helper/solana");

// The original program was upgraded to v6.1 in place. The standalone v6
// deployment uses the same CubicPool discriminator and 1683-byte layout.
const POOL_PROGRAMS = [
  "8iQtGj9mcUfFUGaiCpPy89swC3s8YTC8FhVZWfgeZhwu",
  "6DhW1Ek5WLJSnFSpBBGYeVRbRiWtCXHbqyGJ6LcVZgH9",
];
const POOL_DISCRIMINATOR = Buffer.from([137, 210, 42, 22, 209, 156, 43, 78]).toString("base64");
const V3_SIZE = 1154;
const V4_SIZE = 1683;
const V61_SIZE = 2304;

// All offsets include the discriminator. v3 stores ten-element parallel
// arrays. v4–v6.1 store ten 144-byte TokenSlots starting at byte 179.
// v6.1 appends creator and LP surge fee arrays at bytes 1696 and 1776.
function getReserves(data, pool) {
  const size = data.length;
  if (![V3_SIZE, V4_SIZE, V61_SIZE].includes(size))
    throw new Error(`Unsupported Coffer pool size ${size} at ${pool}`);

  const tokenCount = data[41];
  if (tokenCount > 10) throw new Error(`Invalid Coffer token count ${tokenCount} at ${pool}`);

  const reserves = [];
  for (let i = 0; i < tokenCount; i++) {
    const slot = 179 + i * 144;
    const mintOffset = size === V3_SIZE ? 50 + i * 32 : slot;
    const programOffset = size === V3_SIZE ? 370 + i * 32 : slot + 32;
    const actual = data.readBigUInt64LE(size === V3_SIZE ? 850 + i * 8 : slot + 96);
    const protocolFees = data.readBigUInt64LE(size === V3_SIZE ? 936 + i * 8 : slot + 104);
    const creatorFees = size === V61_SIZE ? data.readBigUInt64LE(1696 + i * 8) : 0n;
    const surgeFees = size === V61_SIZE ? data.readBigUInt64LE(1776 + i * 8) : 0n;
    if (actual + surgeFees === 0n) continue;

    const mint = new PublicKey(data.subarray(mintOffset, mintOffset + 32));
    const tokenProgram = new PublicKey(data.subarray(programOffset, programOffset + 32));
    reserves.push({
      mint: mint.toBase58(),
      vault: getAssociatedTokenAddress(mint, pool, tokenProgram),
      lpBalance: actual + surgeFees,
      feesOwed: protocolFees + creatorFees,
    });
  }
  return reserves;
}

async function tvl(api) {
  const connection = getConnection();
  const accountsByProgram = await Promise.all(POOL_PROGRAMS.map(program =>
    connection.getProgramAccounts(new PublicKey(program), {
      commitment: "finalized",
      filters: [{ memcmp: { offset: 0, bytes: POOL_DISCRIMINATOR, encoding: "base64" } }],
    })
  ));

  const reserves = [];
  const lpMints = new Set();
  for (const accounts of accountsByProgram) {
    for (const { pubkey, account } of accounts) {
      const [lpMint] = PublicKey.findProgramAddressSync([Buffer.from("bpt_mint"), pubkey.toBuffer()], account.owner);
      lpMints.add(lpMint.toBase58());
      reserves.push(...getReserves(account.data, pubkey));
    }
  }

  // A disabled pool can still hold deposits. Emergency withdrawals can also
  // drain a vault without updating the pool's books, so cap by backing.
  const underlying = reserves.filter(({ mint }) => !lpMints.has(mint));
  const vaults = await getMultipleAccounts(underlying.map(({ vault }) => vault));
  underlying.forEach(({ mint, lpBalance, feesOwed }, i) => {
    if (!vaults[i]) return;
    const available = vaults[i].data.readBigUInt64LE(64) - feesOwed;
    if (available > 0n) api.add(mint, available < lpBalance ? available : lpBalance);
  });
}

module.exports = {
  timetravel: false,
  methodology: "Counts vault-backed LP reserves across both Coffer Solana pool programs, including paused pools and v6.1 LP surge fees. Excludes virtual liquidity, protocol and creator fees, unsolicited transfers and Coffer LP tokens held by other pools.",
  solana: { tvl },
};
