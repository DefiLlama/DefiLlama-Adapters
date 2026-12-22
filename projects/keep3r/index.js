const abis = {
  userInfo: "function userInfo(uint256, address) view returns (uint256 amount, uint256 rewardDebt)",
  totalBorrows: "uint256:totalBorrows",
  priceRegistry: "function price(address _forex) view returns (uint256)",
  totalSupply: "uint256:totalSupply",
};
const ADDRESSES = require('../helper/coreAssets.json')
const registry = {
  KP3R: "0x1ceb5cb57c4d4e2b2433641b95dd330a33185a44",
  KP3RV2: "0xeb02addCfD8B773A5FFA6B9d1FE99c566f8c44CC",
  VKP3R: "0x2FC52C61fB0C03489649311989CE2689D93dC1a2",
  KPR_LDO_SUSHI_POOL: "0x79e0d4858af8071349469b6589a3c23c1fe1586e",
  KPR_WETH_SUSHI_POOL: "0xaf988aff99d3d0cb870812c325c588d8d8cb7de8",
  KPR_MM_SUSHI_POOL: "0x18ee956e99cc606530c20d9cadd6af5ece08d89f",
  KPR_AMOR_SUSHI_POOL: "0x9c2efb900290402fd2b891170085b9d651bfc5ce",
  USDC_ibAUD_POOL: "0x71852e888a601c9bbb6f48172a9bfbd8010aa810",
  USDC_ibEUR_POOL: "0x5271d250bf9528981846a9dd94a97cbbe7318817",
  USDC_ibKRW_POOL: "0xa42f219d4394216d851d75dcb6b742595146379c",
  USDC_ibJPY_POOl: "0xeaebf8736ec441eecec31533ebd3a21d61caa252",
  USDC_ibGBP_POOL: "0x8704850232ab7f3490f64b14fd8c8b3e6e411914",
  USDC_ibCHF_POOL: "0x1f2bcc260483443a9dd686307bb2809a78400a4f",
  BOND_TREASURY: "0xc43b3b33b21dfcef48d8f35e6671c4f4be4ef8a2",
  SEUR: "0xd71ecff9342a5ced620049e616c5035f1db98620",
  SAUD: "0xF48e200EAF9906362BB1442fca31e0835773b8B4",
  SGBP: "0x97fe22E7341a0Cd8Db6F6C021A24Dc8f4DAD855F",
  SKRW: "0x269895a3dF4D73b077Fc823dD6dA1B95f72Aaf9B",
  SJPY: "0xF6b1C627e95BFc3c1b4c9B825a032Ff0fBf3e07d",
  SCHF: "0x0F83287FF768D1c1e17a42F44d644D7F22e8ee1d",
  MIM: "0x99d8a9c45b2eca8864373a26d1459e3dff1e17f3",
  CVX: ADDRESSES.ethereum.CVX,
  DAI: ADDRESSES.ethereum.DAI,
  SUSHI: ADDRESSES.ethereum.SUSHI,
  CRV: ADDRESSES.ethereum.CRV,
  CVXCRV: ADDRESSES.ethereum.cvxCRV,
  SPELL: "0x090185f2135308BaD17527004364eBcC2D37e5F6",
  WETH: ADDRESSES.ethereum.WETH,
  LDO: ADDRESSES.ethereum.LIDO,
  ARMOR: "0x1337def16f9b486faed0293eb623dc8395dfe46a",
  HEGIC: "0x584bc13c7d411c00c01a62e8019472de68768430",
  MM: "0xa283aA7CfBB27EF0cfBcb2493dD9F4330E0fd304",
  YEARN_DEPLOYER: "0x0D5Dc686d0a2ABBfDaFDFb4D0533E886517d4E83",
  MASTERCHEF: "0xc2EdaD668740f1aA35E4D8f227fB8E17dcA888Cd",
  FF_REGISTRY: "0x5C08bC10F45468F18CbDC65454Cbd1dd2cB1Ac65",

  Kp3rV2Klps: {
    KP3R_WETH_1_PERCENT: "0x3f6740b5898c5D3650ec6eAce9a649Ac791e44D7",
  },

  Kp3rV1Slps: {
    SUSHI_KP3R_ETH: "0xaf988afF99d3d0cb870812C325C588D8D8CB7De8",
    SUSHI_KP3R_LDO: "0x79e0D4858AF8071349469B6589a3c23C1fE1586E",
    SUSHI_ARMOR_KP3R: "0x9C2Efb900290402fd2b891170085B9d651bfC5Ce",
    SUSHI_KP3R_MM: "0x18EE956E99cC606530C20d9CAdD6AF5EcE08d89F",
    SUSHI_KP3R_HEGIC: "0x19bF7b6821473BeA075F207D6269209c856896F6",
  },

  // v2 gauges
  ibCrvGauges: {
    EUR: "0x19b080FE1ffA0553469D20Ca36219F17Fcf03859",
    AUD: "0x3F1B0278A9ee595635B61817630cC19DE792f506",
    GBP: "0xD6Ac1CB9019137a896343Da59dDE6d097F710538",
    KRW: "0x8461A004b50d321CB22B7d034969cE6803911899",
    JPY: "0x8818a9bb44Fbf33502bE7c15c500d0C783B73067",
    CHF: "0x9c2C8910F113181783c249d8F6Aa41b51Cde0f0c",
  },

  // Iron Bank Collateral
  cTokens: {
    CYEUR: "0x00e5c0774a5f065c285068170b20393925c84bf3",
    CYJPY: "0x215F34af6557A6598DbdA9aa11cc556F5AE264B1",
    CYGBP: "0xecaB2C76f1A8359A06fAB5fA0CEea51280A97eCF",
    CYCHF: "0x1b3E95E8ECF7A7caB6c4De1b344F94865aBD12d5",
    CYAUD: "0x86BBD9ac8B9B44C95FFc6BAAe58E25033B7548AA",
    CYKRW: "0x3c9f5385c288cE438Ed55620938A4B967c080101",
  },

  ibTokens: {
    IBEUR: "0x96e61422b6a9ba0e068b6c5add4ffabc6a4aae27",
    IBJPY: "0x5555f75e3d5278082200Fb451D1b6bA946D8e13b",
    IBGBP: "0x69681f8fde45345C3870BCD5eaf4A05a60E7D227",
    IBCHF: "0x1CC481cE2BD2EC7Bf67d1Be64d4878b16078F309",
    IBAUD: "0xFAFdF0C4c1CB09d430Bf88c75D88BB46DAe09967",
    IBKRW: "0x95dFDC8161832e4fF7816aC4B6367CE201538253",
  },
};
const { staking } = require('../helper/staking');
const { sumTokens2 } = require("../helper/unwrapLPs.js");

const IB_TOKENS = Object.values(registry.ibTokens)

async function getIbTokenPrices(api) {
  return api.multiCall({
    calls: IB_TOKENS.map((token) => ({ target: registry.FF_REGISTRY, params: [token] })),
    abi: abis.priceRegistry,
  })
}

function getIbTokenUSD(rawBalance, price) {
  return (BigInt(rawBalance) * BigInt(price)) / (10n ** 30n)
}

function getRawIbTokenBalance(balances, token) {
  const suffix = token.toLowerCase()
  return Object.entries(balances)
    .filter(([key]) => key.toLowerCase().endsWith(suffix))
    .reduce((sum, [, value]) => sum + BigInt(value), 0n)
}

async function borrowed(api) {
  const cyTokens = Object.values(registry.cTokens);
  const borrowed = await api.multiCall({ calls: cyTokens, abi: abis.totalBorrows })
  const prices = await getIbTokenPrices(api)

  let totalUSD = 0n
  for (let i = 0; i < IB_TOKENS.length; i++) {
    totalUSD += getIbTokenUSD(borrowed[i], prices[i])
  }
  api.addUSDValue(Number(totalUSD) / 1e6)
  return api.getBalances()
}

async function tvl(api) {
  const tokens = [
    registry.CVX,
    registry.DAI,
    registry.KP3R,
    registry.SUSHI,
    registry.CRV,
    registry.CVXCRV,
    registry.SPELL,
    registry.WETH,
    registry.KPR_WETH_SUSHI_POOL,
    registry.USDC_ibAUD_POOL,
    registry.USDC_ibEUR_POOL,
    registry.USDC_ibKRW_POOL,
    registry.USDC_ibJPY_POOl,
    registry.USDC_ibGBP_POOL,
    registry.USDC_ibCHF_POOL,
  ].concat(IB_TOKENS)

  await api.sumTokens({
    tokens, owners: [registry.YEARN_DEPLOYER, registry.BOND_TREASURY].concat(
      Object.values(registry.cTokens),
      Object.values(registry.ibCrvGauges)
    ),
  })
  await api.sumTokens({ tokens: Object.values(registry.Kp3rV2Klps), owner: registry.KP3RV2, })
  await api.sumTokens({ tokens: Object.values(registry.Kp3rV1Slps), owner: registry.KP3R, })
  const balances = await sumTokens2({ api, resolveLP: true, })
  const prices = await getIbTokenPrices(api)
  let totalUSD = 0n
  for (let i = 0; i < IB_TOKENS.length; i++) {
    totalUSD += getIbTokenUSD(getRawIbTokenBalance(balances, IB_TOKENS[i]), prices[i])
  }
  api.deleteTokens(IB_TOKENS)
  api.addUSDValue(Number(totalUSD) / 1e6)
  return api.getBalances()
}

module.exports = {
  ethereum: {
    tvl,
    staking: staking(registry.VKP3R, registry.KP3R),
    borrowed
  },
};
