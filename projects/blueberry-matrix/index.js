const WFUSE_VAULT = "0xf1227c2419f3535d918B0174b7Df5AbC602d718e";
const USDC_VAULT = "0x1d8E8039BB0579AbAD230f4B9Cc05dF8815c8b52";
const WFUSE = "0x0BE9e53fd7EDaC9F859882AfdDa116645287C629";
const USDC = "0xc6Bc407706B7140EE8Eef2f86F9504651b63e7f9";

async function tvl(api) {
  // totalAssets() already excludes accumulated protocolFees, so add both.
  const wfuseTvl = await api.call({
    abi: "uint256:totalAssets",
    target: WFUSE_VAULT,
  });
  api.add(WFUSE, wfuseTvl);

  const wfuseFees = await api.call({
    abi: "uint256:protocolFees",
    target: WFUSE_VAULT,
  });
  api.add(WFUSE, wfuseFees);

  const usdcTvl = await api.call({
    abi: "uint256:totalAssets",
    target: USDC_VAULT,
  });
  api.add(USDC, usdcTvl);

  const usdcFees = await api.call({
    abi: "uint256:protocolFees",
    target: USDC_VAULT,
  });
  api.add(USDC, usdcFees);

  // bbWFUSE staked in the staking contract is already represented by the
  // WFUSE vault's totalAssets(); adding balanceOf(staking) would double count.
}

module.exports = {
  methodology:
    "Counts totalAssets() plus accumulated protocolFees in the WFUSE and USDC vaults. Staked bbWFUSE is not added separately because it is already backed by WFUSE vault assets.",
  start: 45377908,
  fuse: {
    tvl,
  },
};
