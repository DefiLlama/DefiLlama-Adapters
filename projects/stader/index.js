const ADDRESSES = require("../helper/coreAssets.json");
const { nullAddress, sumTokens2 } = require("../helper/unwrapLPs");
const { sumTokensExport } = require("../helper/sumTokens");

// HBARX staking contract, holds the staked HBAR
// https://stader.gitbook.io/stader/hedera/smart-contracts
const HBARX_STAKING = "0.0.1412503";
// Two pool contracts from the same deployer. Around 00:00 UTC each day the staking
// contract moves all of its HBAR into these for ~15 minutes and then pulls it back,
// so reading only HBARX_STAKING at that time returns 0. They hold 1 HBAR otherwise.
const HBARX_POOLS = ["0.0.1412476", "0.0.1412488"];

// BNBx (BSC) and MaticX (Ethereum) liquid staking contracts
const BNBX = "0x1bdd3Cf7F79cfB8EdbB955f20ad99211551BA275";
const BNBX_STAKE_MANAGER = "0x3b961e83400D51e6E1AF5c450d3C7d7b80588d28";
const MATICX = "0xf03A7Eb46d01d9EcAA104558C732Cf82f6B6B645";

async function bscTvl(api) {
  const totalSupply = await api.call({ abi: "erc20:totalSupply", target: BNBX });
  const totalBnb = await api.call({
    abi: "function convertBnbXToBnb(uint256) view returns (uint256)",
    target: BNBX_STAKE_MANAGER,
    params: [totalSupply],
  });
  api.addGasToken(totalBnb);
}

async function ethTvl(api) {
  return await api.call({ abi: "uint256:totalAssets", target: "0xcf5ea1b38380f6af39068375516daf40ed70d299" });
}

module.exports = {
  timetravel: false,
  methodology: "We aggregated the assets staked across Stader staking protocols",
  /*terra: { tvl },*/
  hedera: { tvl: sumTokensExport({ owners: [HBARX_STAKING, ...HBARX_POOLS] }) },
  fantom: { tvl: () => ({}) },
  terra2: { tvl: () => ({}) },
  bsc: { tvl: bscTvl },
  near: { tvl: () => ({}) },
  ethereum: {
    tvl: async (api) => {
      const nodeOperatorRegistry = "0x4f4bfa0861f62309934a5551e0b2541ee82fdcf1";
      const nodeOperatorCount = await api.call({
        abi: "uint256:totalActiveValidatorCount",
        target: nodeOperatorRegistry,
      });

      const SDCollateralPoolAddress =
        "0x7Af4730cc8EbAd1a050dcad5c03c33D2793EE91f";
      const SDTokenAddress = "0x30D20208d987713f46DFD34EF128Bb16C404D10f";

      const sdBalance = await api.call({
        abi: "erc20:balanceOf",
        target: SDTokenAddress,
        params: SDCollateralPoolAddress,
      });

      const SDToEth = await api.call({
        abi: "function convertSDToETH(uint256) view returns (uint256)",
        target: SDCollateralPoolAddress,
        params: [sdBalance],
      });

      const totalPooledPol = await api.call({
        abi: "uint256:getTotalPooledMatic",
        target: MATICX,
      });

      const balances = {
        [nullAddress]:
          +SDToEth + +(await ethTvl(api)) + +nodeOperatorCount * 4 * 1e18, // 4 ETH per node operator
        [ADDRESSES.ethereum.POL]: totalPooledPol,
      };
      return sumTokens2({
        api,
        balances,
        owner: nodeOperatorRegistry,
        tokens: [nullAddress],
      });
    },
  },
  hallmarks: [['2022-05-07', "UST depeg"]],
};
