// Skycore (https://www.skycore.finance): Skyvault, a shared vault for Aero sAERO vote NFTs on Base.
// Depositors hand their sAERO NFT to the vault; it votes them and pays the rewards out weekly in USDC.
// One vault, two contracts: depositors move from V3.2 to V3.3 over time, an sAERO is in one of them at a time.
const SKYVAULTS = [
  '0x1b8a86D3a877dD4e5f1Af3488aF9b53F66Ec4243', // SAeroVoteVault V3.2
  '0x3931611f84C8697c51d206F1bA65d3eB3798Ad53', // SAeroVoteVault V3.3
];
const SAERO_VOTING_ESCROW = '0xBF7977E1521e9a3032bf7243Ee4712f311f13915'; // Aero sAERO
const AERO = '0x3f5bF3EdAc59d650D8fDf9657a71F2f904A3a4Ee'; // Aero AERO (new token), what an sAERO stakes
const SAERO_STAKED_ABI = 'function staked(uint256) view returns (uint128 amount, uint48 end, bool isPermanent)';

async function tvl(api) {
  const counts = await api.multiCall({ target: SAERO_VOTING_ESCROW, abi: 'erc20:balanceOf', calls: SKYVAULTS });
  const ids = await api.multiCall({
    target: SAERO_VOTING_ESCROW,
    abi: 'function tokenOfOwnerByIndex(address, uint256) view returns (uint256)',
    calls: SKYVAULTS.flatMap((vault, v) => [...Array(+counts[v]).keys()].map((i) => ({ params: [vault, i] }))),
  });
  const staked = await api.multiCall({ target: SAERO_VOTING_ESCROW, abi: SAERO_STAKED_ABI, calls: ids });
  staked.forEach((s) => api.add(AERO, s.amount));
}

module.exports = {
  doublecounted: true,
  start: '2026-12-10',
  methodology: 'TVL is the AERO staked in the sAERO vote NFTs held by the Skyvault vault contracts on Base: every sAERO they hold, valued at its staked AERO.',
  base: { tvl },
};
