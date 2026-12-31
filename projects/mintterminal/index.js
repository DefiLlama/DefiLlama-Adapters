const { getProvider, sumTokens2 } = require('../helper/solana');
const { PublicKey } = require('@solana/web3.js');

const PROGRAM_ID = new PublicKey('cbVU2Yavor2XCxK8bnXoLjd1Lw11JngQAnkKjTu9PL3');

async function tvl() {
  const provider = getProvider();
  const accounts = await provider.connection.getProgramAccounts(PROGRAM_ID, {
    dataSlice: { offset: 0, length: 0 },
  });

  const solOwners = accounts.map((acc) => acc.pubkey.toBase58());
  return sumTokens2({ solOwners });
}

module.exports = {
  timetravel: false,
  methodology:
    'Tracks native SOL liquidity locked across active MintTerminal bonding curve PDAs on Solana prior to Raydium CPMM graduation.',
  solana: {
    tvl,
  },
};
