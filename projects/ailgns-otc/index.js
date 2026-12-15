const { sumTokensExport } = require("../helper/unwrapLPs");

// Pricing note: this adapter returns raw escrow balances only, with no
// hardcoded prices or token substitutions. DefiLlama coins does not yet
// price Anubis AiLGNS or gLGNS. Their public onchain price sources are the
// RocketSwap V2 pools AiLGNS/DAI 0x0a1Cce65d995C6C5100e6F5bA3c388Ef34CEcaf0
// and gLGNS/DAI 0x8c4ea5dac01e2e8fb67f50201aa2e10a6949c58d (factory
// 0xaf6F4e641C86A25518509BC840051A8652Af598A); pricing is requested through
// DefiLlama's Coin Price Support form, see the PR description.

// Anubis tokens
const ANUBIS_AILGNS = "0x256EdB652db43E721EC6A12B6b51b6967D3bb8cB";
const ANUBIS_LGNS = "0x4D1D808a081FdAc440703b3765FC61f8028C06B8";
const ANUBIS_GLGNS = "0xf140a92c156e76f5a1d3d6f96284b250330f8f4c";
const ANUBIS_DAI = "0x83fd06F0846d9D90B3016bF670Efe2E0B11cDe14";

// Anubis OTC escrow contracts operated for ailgns.dev
const ANUBIS_AILGNS_OTC = "0x4e730be6d46be71223ded5a32dc45799f6d4bc15";
const ANUBIS_LGNS_OTC = "0xb6a7a3be9a17ad241665ab9bddbd9a573d488818";
const ANUBIS_GLGNS_OTC = "0x2b0ab121d60f823fffc4cef75af26055df388e2b";

// Polygon
const POLYGON_LGNS = "0xeB51D9A39AD5EEF215dC0Bf39a8821ff804A0F01";
const POLYGON_DAI = "0x8f3Cf7ad23Cd3CaDbD9735AFf958023239c6A063";
const POLYGON_LGNS_OTC = "0x4060f38d3e837843b69014d9f85ecfb3e29fa2db";

module.exports = {
  methodology:
    "TVL is the sum of ERC-20 balances actually held in ailgns.dev's own OTC escrow contracts: AiLGNS, LGNS and gLGNS markets on Anubis, the LGNS market on Polygon, and DAI balances held in those same escrow contracts. Lending, NFT escrow, LP escrow, external DEX or protocol pools, wallets and token supply outside the escrow contracts are excluded. No token substitutions are used.",
  misrepresentedTokens: false,
  anubi: {
    tvl: sumTokensExport({
      tokensAndOwners: [
        [ANUBIS_AILGNS, ANUBIS_AILGNS_OTC],
        [ANUBIS_DAI, ANUBIS_AILGNS_OTC],
        [ANUBIS_LGNS, ANUBIS_LGNS_OTC],
        [ANUBIS_DAI, ANUBIS_LGNS_OTC],
        [ANUBIS_GLGNS, ANUBIS_GLGNS_OTC],
        [ANUBIS_DAI, ANUBIS_GLGNS_OTC],
      ],
    }),
  },
  polygon: {
    tvl: sumTokensExport({
      tokensAndOwners: [
        [POLYGON_LGNS, POLYGON_LGNS_OTC],
        [POLYGON_DAI, POLYGON_LGNS_OTC],
      ],
    }),
  },
};
