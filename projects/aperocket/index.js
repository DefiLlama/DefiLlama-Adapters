const { staking } = require("../helper/staking");
const { sumTokens2 } = require("../helper/unwrapLPs");

// V2 vaults were deployed at BSC block 11317154 (2021-09-28 20:24 UTC)
const V2_VAULTS_START_TIMESTAMP = 1632860676;
// The adapter switched to V2 vaults only on 2022-01-17; before that the V1 vaults still held deposits
const V1_VAULTS_END_TIMESTAMP = 1642377600;

const V1_VAULTS_CONTRACTS_BSC = [
  "0x5f7faeFC9606FfE8B519DDC2Acf3A12e5767a7EE",
  "0x858CD232B2236da873f8F72518a6deD3eBa7F1aF",
  "0xd0177E5Bde32765d1493D80f9b343a4E52010F5D",
  "0xdc8b4ABB0053e8443b964fb4c0680b55E21ca87d",
  "0x542618f90F2CA668D12d53b50B5008C2b3Acece7",
  "0x6708b15e3b845768712bc78a182c76fdc30b8421",
  "0x9d82Bb1983409bf79E599019F948EC36A3Bb05aD",
  "0xAd1E51D935D6d25B6483F6846b5bbBc1e20df3ef",
  "0xe927c82E2Ec5C2e045D58145854B8Fad48a3283A",
  "0xEAbbE6225F82655032ff049dfA461785a1965543",
  "0x9a9d0374E05589C3F0b5C27B32119800a2e295cA",
  "0xB8FDa49A709E9D00274053D9Ed34CCa1B4BB21f8",
];

const V2_VAULTS_CONTRACTS_BSC = [
  "0xa13eF34F11cD905A1aACe891e3Fd1b355D770e7F", // BANANA
  "0x41b726444CcD5137A7Ec1Fbb870b9eFF57F89E89", // CAKE
  "0xA298f622E8B46491749C1ccDBe2DfFA13049A930", // BSW
  "0xa126C7f00875343f233e3c2f95067c80ab5B068a", // BANANA-BNB LP (ApeSwap)
  "0xD259A715De1fB30AD76Cc9580e68A15Ee9D12Dc2", // BANANA-BNB LP Maximizer (ApeSwap)
  "0x313adEc67e70a86Bd1166CCAcB8aCA932f28E95B", // CAKE-BNB LP (PancakeSwap)
  "0xaC3184b1F2888caaB5A7dE1381707c15c153B04A", // CAKE-BNB LP Maximizer (PancakeSwap)
  "0xB8469e8A7a8893E4c698B3De8163906386861B96", // BSW-BNB LP (Biswap)
  "0x76a3fE4350F13042EC179E5240bC68349d2AAD35", // BSW-BNB LP Maximizer (Biswap)
  "0x1c86DB4820Acb4Dd91A80a8874afb82251aeb937", // BANANA-BUSD LP (ApeSwap)
  "0xf3D78aE6A67D391fd894ee8f4da7842EC07CF446", // BANANA-BUSD LP Maximizer (ApeSwap)
  "0x34d1f4FA762c85f363cb5907Ca0BAcF53aBac866", // BSW-USDT LP (Biswap)
  "0xcf02e68b900Ce87F8715CAEF8b8a9e212b9158A1", // BUSD-BNB LP (PancakeSwap)
  "0x7dBB2b2Fd312710C805D4c78EE55ca1F8750Bace", // BUSD-BNB LP (ApeSwap)
  "0xa8A2c0aa4C050D2cB5C1Ac224A31c76492A35B80", // BNB-BUSD LP (Biswap)
  "0x101bCD396DDFb934072a171Bc4F625B85D505C78", // BUSD-BNB LP Maximizer (ApeSwap)
  "0xBC84830C42cedc1A32b665BfEaB3Fb16bcdFb8e3", // BNB-BUSD LP Maximizer (Biswap)
  "0xd9137C7be7a3117941317d525B06c441eAC7380d", // ETH-BNB LP Maximizer (ApeSwap)
  "0xe1F45D11B5D0Ddbe300cADFeFd7021Ac750a4281", // BUSD-USDC LP (ApeSwap)
  "0x1119FBECe0F576D318ce489886d05A098e94961F", // BUSD-USDC LP Maximizer (ApeSwap)
  "0x0Edf919fe5cDA4c7fA02AE7de77243cecedFd036", // ADA-BNB LP (ApeSwap)
  "0x8ADDf5FcE06B9F93cBf1F8B2ef580b25D1EDBE56", // ADA-BNB LP Maximizer (ApeSwap)
  "0x8747431ddFf6069f32ad8eE0Da51084432F8594C", // BUSD-USDT LP (ApeSwap)
  "0xC8bba6AC77804b3b6b28D6C5890b98fb935F361F", // BUSD-USDT LP Maximizer (ApeSwap)
  "0x8E1fcB9b48A299b71d7a4CDc24F11439cF253126", // BNB-USDT LP (Biswap)
  "0x681969eBfC476E8208CA551fA364e8FE6a19242F", // ETH-BTCB LP (Biswap)
  "0x1AFB491895D301a7cea026a5c65316b2C05A56B4", // ETH-BTCB LP Maximizer (Biswap)
];
const HISTORICAL_CG_MAP = {
  "0xe9e7cea3dedca5984780bafc599bd69add087d56": "binance-usd",
  "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d": "usd-coin",
  "0x55d398326f99059ff775485246999027b3197955": "tether",
  "0x2170ed0880ac9a755fd29b2688956bd959f933f8": "ethereum",
  "0x7130d2a12b9bcbfae4f2634d864a1df1ce3ead9c": "bitcoin",
  "0x603c7f932ed1fc6575303d8fb018fdcbb0f39a95": "apeswap-finance",
};

const bscTvl = async (api) => {
  const timestamp = api.timestamp ? Number(api.timestamp) : Date.now() / 1000;
  if (timestamp < V1_VAULTS_END_TIMESTAMP) {
    const tokens = await api.multiCall({ abi: 'address:stakingToken', calls: V1_VAULTS_CONTRACTS_BSC });
    const bals = await api.multiCall({ abi: 'uint256:balance', calls: V1_VAULTS_CONTRACTS_BSC });
    api.add(tokens, bals);
  }
  if (timestamp >= V2_VAULTS_START_TIMESTAMP) {
    const tokens = await api.multiCall({ abi: 'address:STAKING_TOKEN', calls: V2_VAULTS_CONTRACTS_BSC });
    const bals = await api.multiCall({ abi: 'uint256:balance', calls: V2_VAULTS_CONTRACTS_BSC });
    api.add(tokens, bals);
  }
  await sumTokens2({ api, resolveLP: true });

  if (timestamp <= V1_VAULTS_END_TIMESTAMP) {
    const balances = api.getBalances();
    for (const [addr, cgId] of Object.entries(HISTORICAL_CG_MAP)) {
      const key = `bsc:${addr}`;
      if (balances[key]) {
        api.addCGToken(cgId, Number(balances[key]) / 1e18);
        api.removeTokenBalance(addr);
      }
    }
  }
};

module.exports = {
  bsc: {
    tvl: bscTvl,
    staking: staking("0xFfDcD49d902d71445B93DCbFa51E2F9797de05C9", "0x603c7f932ED1fc6575303D8Fb018fDCBb0f39a95"),
  },  
  methodology: `TVL consists of deposits made to the Earn Vaults of ApeRocket minus the 'SPACE' vault and the 'SPACE-BNB' pool2 vault which are created using the protocol's native token.`,
  misrepresentedTokens: true,
};
