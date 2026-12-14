const { get_account_tvl } = require("../helper/chain/eos");

// Player-prepaid WAX for randomness fees. The liquid balance of this
// account equals the sum of dropenginemd::rngbalances.
const ENGINE = "dropenginemd";

async function tvl() {
  return get_account_tvl(ENGINE, [["eosio.token", "WAX", "wax"]], "wax");
}

module.exports = {
  timetravel: false,
  methodology:
    "TVL is the WAX balance of dropenginemd. That balance is the sum of player prepaid randomness-fee deposits in the rngbalances table. GEMS held by dropsvaultmd is the protocol's own unissued reserve and is excluded. Unclaimed GEMS rewards are the protocol token and are excluded.",
  wax: {
    tvl,
  },
};
