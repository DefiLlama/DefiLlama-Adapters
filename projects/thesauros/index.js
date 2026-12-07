const ADDRESSES = require('../helper/coreAssets.json');
const { sumTokens2 } = require('../helper/unwrapLPs');

// Each standalone vault is paired with the first block at which it is initialized.
const config = {
  arbitrum: {
    start: '2025-09-19',
    vaults: [
      [380763612, '0x57C10bd3fdB2849384dDe954f63d37DfAD9d7d70'], // USDC
      [380763688, '0xcd72118C0707D315fa13350a63596dCd9B294A30'], // USDT
      [395658318, '0xA69AC7E2216B0924Fd50f7a9fdDeB98ecC64d76D'], // USDC
      [491503910, '0x4E5c0A4C11d713002D74bA43a458efc31bc76378'], // USDC
    ],
    agent: '0x10DaB1A9BB794A53849D295fF08768345888Ddd9',
    agentBlock: 509725843,
  },
  base: {
    start: '2025-09-23',
    vaults: [
      [35931606, '0x386b6872358981f199BF23f12c369dB26a5F2869'],
      [38731883, '0x6C7013b3596623d146781c90b4Ee182331Af6148'],
      [42024296, '0xCA6029f2d5f5d36DA047206Ae7A254Fa80F579B8'],
      [49576045, '0x3C7739173cca612B6394EE57131458185A5beC44'],
    ],
    agent: '0x3BAf244cAB9a35F75e5F606704Ad7A9D09C16B83',
    agentBlock: 51906260,
  },
  ethereum: {
    start: '2026-01-20',
    vaults: [
      [24277032, '0x839E57080C18195D8D343a02c2f623b5916f7383'],
      [26026159, '0xc3156Da39EeEa9De80F1d74b497C0E4A7030Aae3'],
    ],
    agent: '0x0f273129689D44e7cB87995A8C64FBEb1CECdFB4',
    agentBlock: 26522505,
  },
  plasma: {
    start: '2026-08-06',
    vaults: [[29065973, '0x2Ed9B7fB6Bbe0920145B2a79c18C3f7cFCAE3C99']], // USDT0
  },
  monad: {
    start: '2026-08-06',
    vaults: [[93601302, '0x40F1fBf6a92155a6D321c09936234BFEb9Ec4760']], // USDC
  },
};

async function tvl(api) {
  const { start, vaults, agent, agentBlock } = config[api.chain];
  if (api.timestamp < Date.parse(start) / 1000) return {};
  const block = await api.getBlock();
  const calls = vaults.filter(([fromBlock]) => block >= fromBlock).map(([, address]) => address);
  if (calls.length) await api.erc4626Sum({ calls, isOG4626: true });

  // The Base EpochVault holds cash for deposits and redemptions between settlements.
  if (api.chain === 'base' && block >= 51906248) {
    await api.sumTokens({ token: ADDRESSES.base.USDC, owner: '0x33c4F5Efc49DCEa72bfA8Fe62e5Cb7B3226d7cB6' });
  }
  if (agent && block >= agentBlock) {
    const [usdc, idle, strategy, shares] = await api.batchCall(
      ['address:asset', 'uint256:idle', 'address:strategy', 'uint256:strategyShares'].map(abi => ({ target: agent, abi }))
    );
    api.add(usdc, idle);
    if (BigInt(shares) > 0n) {
      const assets = await api.call({ target: strategy, abi: 'function convertToAssets(uint256) view returns (uint256)', params: [shares] });
      api.add(usdc, assets);
    }
  }
  return sumTokens2({ api });
}

module.exports = {
  doublecounted: true,
  methodology: 'Counts the underlying assets of standalone vaults. For USDC Multichain, counts USDC held by the Base EpochVault and each ChainAgent, plus the underlying value of the strategy shares held by that agent on its chain. USDC in transit is counted upon receipt.',
  start: '2025-09-19',
  hallmarks: [
    ['2025-09-19', "Protocol launch"],
    ['2026-08-06', "V2 launch and expansion to Plasma and Monad"],
  ],
};

Object.entries(config).forEach(([chain, { start }]) => {
  module.exports[chain] = { start, tvl };
});
