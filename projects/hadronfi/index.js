const { PublicKey } = require("@solana/web3.js");
const { getConnection, sumTokens2, getAssociatedTokenAddress } = require("../helper/solana");

// HadronFi pool Config account (no discriminator). Both deployments share this prefix:
//   state u8 @0 (4 = Closed), mint_x @41, mint_y @73, token_program_x @184, token_program_y @216
// Each pool's two vaults are the Config PDA's associated token accounts for mint_x / mint_y.
const PROGRAMS = [
  // current program (June 2026 onwards), Config = 724 bytes
  { program: "HADRoNbLovyqhCsocfYQYB7QdfCAAinN9HTePvBCVDQ8", configSize: 724 },
  // first deployment (Feb-Jun 2026), Config = 248 bytes
  { program: "Q72w4coozA552keKDdeeh2EyQw32qfMFsHPu6cbatom", configSize: 248 },
];
const STATE_CLOSED = 4;

async function tvl(api) {
  const connection = getConnection();
  const tokenAccounts = [];

  for (const { program, configSize } of PROGRAMS) {
    const configs = await connection.getProgramAccounts(new PublicKey(program), {
      filters: [{ dataSize: configSize }],
      dataSlice: { offset: 0, length: 248 },
    });

    for (const { pubkey, account } of configs) {
      const data = account.data;
      if (data[0] === STATE_CLOSED) continue;
      const key = (offset) => new PublicKey(data.subarray(offset, offset + 32));
      tokenAccounts.push(getAssociatedTokenAddress(key(41), pubkey, key(184)));
      tokenAccounts.push(getAssociatedTokenAddress(key(73), pubkey, key(216)));
    }
  }

  return sumTokens2({ api, tokenAccounts });
}

module.exports = {
  timetravel: false,
  methodology:
    "Counts the SPL and Token-2022 balances in both token vaults of every HadronFi pool that is not closed. Pools are discovered on-chain from the HadronFi programs' pool Config accounts, and each vault is the pool Config PDA's associated token account for that mint.",
  solana: { tvl },
};
