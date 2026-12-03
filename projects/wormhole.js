const { get } = require("./helper/http");
const url =
  "https://europe-west3-wormhole-message-db-mainnet.cloudfunctions.net/tvl";
let _response;

const chainMap = {
  solana: "1",
  ethereum: "2",
  terra: "3",
  bsc: "4",
  polygon: "5",
  avax: "6",
  oasis: "7",
  algorand: "8",
  aurora: "9",
  fantom: "10",
  karura: "11",
  acala: "12",
  klaytn: "13",
  celo: "14",
  near: "15",
  moonbeam: "16",
  terra2: "18",
  injective: "19",
  sui: "21",
  aptos: "22",
  arbitrum: "23",
  optimism: "24",
  xpla: "28",
  base: "30",
};

// entries the api reports that are not real value
const blacklisted = {
  // GORA (ASA 1138500612): api gives raw base units with TokenDecimals 0, the asset has 9 decimals (100M total supply)
  algorand: ["1138500612"],
  // ACE: ~1B held, more than 6x the 146M ACE supply on coingecko, the bsc token reports a ~3.9e22 totalSupply
  bsc: ["0xc27A719105A987b4c34116223CAE8bd8F4B5def4"],
};

module.exports = {
  timetravel: false,
  methodology:
    "USD value of native assets currently held by Portal contracts. Token prices sourced from CoinGecko.",
  hallmarks: [
    ['2022-05-08', "UST depeg"],
    // ["2022-02-02", "Hacked: Signature Exploit"],
  ],
};

Object.keys(chainMap).forEach((chain) => {
  module.exports[chain] = {
    tvl: async (api) => {
      if (!_response) _response = get(url);
      const res = await _response;
      const chainId = chainMap[chain];
      if (!(chainId in res.AllTime)) return;

      const skip = new Set((blacklisted[chain] || []).map((a) => a.toLowerCase()));
      Object.values(res.AllTime[chainId]).map((c) => {
        if (skip.has(String(c.Address).toLowerCase())) return;
        api.addCGToken(c.CoinGeckoId, c.Amount)
      });

    },
  };
});
// node test.js projects/wormhole.js
