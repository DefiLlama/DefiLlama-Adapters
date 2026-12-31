const { getConfig } = require('../helper/cache');
const ADDRESSES = require('../helper/coreAssets.json');
const { sumTokens2 } = require("../helper/unwrapLPs");
const { addSharedLockboxShare } = require("../helper/opStackSharedLockbox");

const chains = {
  ethereum: 1,
  //   optimism: 10,
  base: 8453,
  pgn: 424,
};
let output = {};

const PORTAL = "0xbEb5Fc579115071764c7423A4f12eDde41f106Ed"; // OptimismPortal
const OLD_LOCKBOX = "0x322b47Ff1FA8D5611F761e3E275C45B71b294D43"; // ETHLockbox (OP Stack Upgrade 16), emptied into the shared lockbox on 2026-12-14
const SKY_ESCROW = "0x467194771dAe2967Aef3ECbEDD3Bf9a310C76C65"; // holds the DAI, USDS and sUSDS bridged through Sky's own bridges, whose escrow() returns it. The token list gives DAI's bridge contract, which holds none

const blacklistedTokens = [
  "0x61cc6af18c351351148815c5f4813a16dee7a7e4"
];

Object.keys(chains).map((chain) => {
  output[chain] = {
    tvl: async (api) => {
      let res = await getConfig('optmism-bridge', "https://static.optimism.io/optimism.tokenlist.json");
      const tokenData = res.tokens.filter(
        (t) => t.chainId == chains[chain]
      );

      const tokens = [
        ADDRESSES.null,
        ...tokenData.map((t) => t.address)
      ];
      const owners = [
        ...new Set(tokenData.map((t) => t.extensions.optimismBridgeAddress)),
      ].filter((o) => o);

      if (chain == "ethereum") {
        owners.push(PORTAL, OLD_LOCKBOX, SKY_ESCROW);
        await addSharedLockboxShare(api, { portal: PORTAL, oldLockbox: OLD_LOCKBOX });
      }
      return sumTokens2({
        api,
        tokens,
        owners,
        fetchCoValentTokens: true,
        blacklistedTokens
      });
    },
  };
});

output.methodology = "Counts assets escrowed on Ethereum for OP Mainnet's canonical bridge: the Optimism token list tokens held by its bridges, and ETH. Since 2026-12-14 the ETH sits in an ETHLockbox shared with Unichain, so OP Mainnet's share is rebuilt from the lockbox events: ETH migrated from its old lockbox, plus deposits, minus withdrawals through its portal.";

module.exports = output;
// node test.js projects/optimisim/index.js
