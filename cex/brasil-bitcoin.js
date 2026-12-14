// Brasil Bitcoin (brasilbitcoin.com.br)
// Wallets from the public proof of reserves address list:
// https://brasilbitcoin.com.br/dashboard-api/proof-of-reserves/reports/1/addresses
// Only wallets with relevant balances are listed; dust addresses are omitted.

const evmWallet = '0xed1f81d5c57abcb707c7c7630a43520d54faba10'

module.exports = {
  bitcoin: 'brasilBitcoin',
  ethereum: { owners: [evmWallet] },
  polygon: { owners: [evmWallet] },
  base: { owners: [evmWallet] },
  bsc: { owners: [evmWallet] },
  tron: { owners: ['TBAD2QmMFB791CL5p7BtHNxVo47LLdqRDK'] },
  solana: { owners: ['3YyU2RKQSdns4qf21oTQnuLykbDG5xY8x8uAmAiCUg6a'] },
  ripple: { owners: ['rMhFPCAoSiam1KecfiSMmfED2kBd1cK8kV'] },
  litecoin: { owners: ['LfPt4mh2qw5oiCWBXj86M9bgtGpcpGkcUv'] },
  doge: { owners: ['DSAu8S1pBgiJdMS5113Pg7DR8dRLB5fx3D'] },
  bitcoincash: { owners: ['1BrasiLb2KMbdtuhb1chAVnS2FvcNGfV9J'] },
  cardano: { owners: ['DdzFFzCqrhsySUZm9V1xtp4zdnrwBYuSNbrtVfKuWJVvZERms2gHnFWHVdrsuzwYW6JZVQzdjrjEeR7eG7r1ACEDvpkAaRh9ggabfLG4'] },
  methodology: "Tracks on-chain balances of Brasil Bitcoin's publicly disclosed reserve wallets, as published in each proof of reserves edition at https://brasilbitcoin.com.br/prova-de-reservas/ (Merkle tree + zk-SNARK, verifier at https://github.com/brbtcoficial/proof-of-reserves-verifier).",
}
