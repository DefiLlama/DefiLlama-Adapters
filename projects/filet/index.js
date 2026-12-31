
const abi = {
  filetFVMAbi: "function minePoolMap(uint256) view returns (tuple(address tokenAddress, uint256 expireType, uint256 actionType, uint256 canSell, address[] minerList, uint256 stakingPrice, uint256 tokenRate, uint256 FILRate, uint256 tokenPrecision, uint256 miniPurchaseAmount, uint256 hasSoldOutToken) mPool, bool isEntity)",
  filetBSCAbi: "function minePoolMap(uint256) view returns (tuple(address tokenInterface, address tokenAddress, uint256 expireType, uint256 actionType, tuple(uint256 canSell, uint256 canNotSell) maxMiningPower, address earlyRedeemFundAccount, address redeemFundAccount, address minerAccount, uint256 stakingPrice, uint256 tokenRate, uint256 FILRate, uint256 tokenPrecision, address recievePaymentAccount, uint256 miniPurchaseAmount, uint256 hasSoldOutToken, uint256 lockInterval, uint256[] poolThredhold, uint256[] serviceFeePercent) mPool, bool isEntity)",
  FiletBSCCurrentAbi: "function minePoolMap(uint256) view returns (tuple(address tokenInterface, address tokenAddress, uint256 expireType, uint256 actionType, tuple(uint256 canSell, uint256 canNotSell) maxMiningPower, address earlyRedeemFundAccount, address redeemFundAccount, address profitFundAccount, address minerAccount, uint256 stakingPrice, uint256 tokenRate, uint256 FILRate, uint256 tokenPrecision, address recievePaymentAccount, uint256 miniPurchaseAmount, uint256 maxPurchaseAmount, uint256 hasSoldOutToken, uint256 lockInterval, uint256[] poolThredhold, uint256[] serviceFeePercent, uint256 lendhubExtraRatio) mPool, bool isEntity)",
}
const { fetchURL } = require('../helper/utils')


const { nullAddress } = require("../helper/tokenMapping");
const { getConfig } = require("../helper/cache");

//bsc staking con
const filetStakingCon_BSC = "0x9c821defD3BBb07C5c786C3bB039051364Fa6F39";
const filetStakingConFlexible_BSC = "0xE989ef3118C685603B86123569340438ab670505";
//bsc FILE con
const filetFILECon_BSC = "0xA8F19840e08dC3f134FF45062b953a2B14E02F5A"
const filetStorageCon_FVM = "0xFca90089d63D099c80A4ae91edCdfC904c2afa8e";
const filetNativeCon = "0xBfd5BB742940a5b059710F4d1216db1F1287F4e0";

const filetStakingCon_HECO = "0x62C7aaCdCCEc32A2E33d5fa535B374f8a4a42566";
const filetStakingConFlexible_HECO = "0x64F23Eb153D7496Fc31C1b38a41068995354773E"

const poolOnFVM180 = 4010
const poolOnFVM360 = 4011

// filet 
const filetAPI = "https://api.filet.finance/pledge/ext/tx/pledgeTxAll"
const minerList = "https://api.filet.finance/pledge/pool/querySpList"
const { sumTokens2 } = require('../helper/unwrapLPs')


const getMinersList = async () => {
  const resp = await getConfig('filet/miner-list', minerList)
  return resp.data.map(({minerId}) => {

      let bytes = Buffer.alloc(20);
      bytes.writeUint8(0xff, 0);
      bytes.writeBigUint64BE(BigInt(minerId), 12);
      return '0x' + bytes.toString('hex')
  });
}

// 

const FIL_BSC = "0x0D8Ce2A99Bb6e3B7Db580eD848240e4a0F9aE153"

// heco and mixin have no on-chain source here, so they still come from the Filet API (down with 502 since 2026-12).
// hecoTvl / mixinTvl / bscTvl are USD values, not FIL amounts: the published bsc and mixin figures moved together with
// the FIL price for a year, and bscTvl matched the FIL held by the BSC staking contracts times the FIL price.
// When the API is down these two legs count nothing, so the on-chain legs keep updating.
let apiTvl
async function getApiTvl(field) {
  if (!apiTvl) apiTvl = fetchURL(filetAPI).then(r => r.data.data).catch(e => {
    console.error(`filet: ${filetAPI} failed, heco and mixin are not counted: ${e.message}`)
    return {}
  })
  return +((await apiTvl)[field] ?? 0)
}

module.exports = {
  timetravel: false,
  misrepresentedTokens: true,
  heco: {
    tvl: async (api) => {
      api.addUSDValue(await getApiTvl('hecoTvl'))
    }
  },
  bsc: {
    // FIL staked in the fixed-term and flexible staking contracts (the fixed-term pools' hasSoldOutToken add up to its FIL balance)
    tvl: (api) => sumTokens2({ api, owners: [filetStakingCon_BSC, filetStakingConFlexible_BSC], tokens: [FIL_BSC] }),
  },
  filecoin: {
    tvl: async (api) => {

      const filetMpool180 = await api.call({    target: filetStorageCon_FVM,    abi: abi.filetFVMAbi, params:[poolOnFVM180] });
      const filetMpool360 = await api.call({    target: filetStorageCon_FVM,    abi: abi.filetFVMAbi, params:[poolOnFVM360] });

      const filetNative_hasSoldOutToken = await api.call({    target: filetNativeCon, abi: "uint256:hasSoldOutToken", params:[] });
      api.add(nullAddress, filetMpool180.mPool.hasSoldOutToken)
      api.add(nullAddress, filetMpool360.mPool.hasSoldOutToken )
      api.add(nullAddress, filetNative_hasSoldOutToken )
  
      // getMinersList
      const minerList = await getMinersList();
      let balances = await sumTokens2({ owner: filetStorageCon_FVM, tokens:[nullAddress], api, });
      return sumTokens2({balances, api, owners: minerList, tokens: [nullAddress]});
    },
  },
  mixin: {
    tvl: async (api) => {
      api.addUSDValue(await getApiTvl('mixinTvl'))
    }
  }
}
