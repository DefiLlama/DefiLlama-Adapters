const { trySumTokens } = require("../helper/chain/cardano");
const { assetsAddresses } = require("../helper/chain/cardano/blockfrost");

const cdpAuthToken = "708f5e6d597fc038d09a738d7be32edd6ea779d6feb32a53668d9050434450"
const stakingAuthToken = "24b458412c2a7f9acb9c53c7ec4325b36806912ed56d2f91bfcf4d265354414b494e475f4d414e414745525f4e4654"

async function tvl() {
    let cdpAddresses = (await assetsAddresses(cdpAuthToken)).map(item => item.address);
  let collateralLocked = await trySumTokens({
    owners: cdpAddresses,
  });
  return collateralLocked;
}

async function staking() {
    let stakingAddresses = (await assetsAddresses(stakingAuthToken)).map(item => item.address);
  let stakedAssets = await trySumTokens({
    owners: stakingAddresses,
    assets: ['533bb94a8850ee3ccbe483106489399112b74c905342cb1792a797a0494e4459', '']
  });
  return stakedAssets;
}

module.exports = {
  timetravel: false,
  cardano: {
    tvl,
    staking,
  },
};