const ADDRESSES = require('../helper/coreAssets.json')
const { staking } = require("../helper/staking");
const { pool2 } = require("../helper/pool2");
const { sumTokens2, } = require("../helper/unwrapLPs")
const abi = {
    "stakingToken": "address:stakingToken",
    "operator": "address:operator",
    "poolLength": "uint256:poolLength",
    "poolInfo": "function poolInfo(uint256) view returns (address lptoken, address token, address gauge, address crvRewards, address stash, bool shutdown)",
    "totalBalanceOf": "function totalBalanceOf(address _account) view returns (uint256)",
    "curveToken": "address:curveToken",
    "balances": "function balances(address) view returns (uint112 locked, uint32 nextUnlockIndex)"
  };
const poolInfos = {}

const templeStakingContract = "0xEc3C1aBDAb15EbC069ec5e320EaACf716eDfC011";
const temepleGnosisAddress = "0xb1bd5762faf7d6f86f965a3ff324bd81bb746d00";
const templePool2Contract = '0x10460d02226d6ef7B2419aE150E6377BdbB7Ef16'
const TEMPLE_FRAX_LP = '0x6021444f1706f15465bee85463bcc7d7cc17fc03'
const TEMPLE = "0x470ebf5f030ed85fc1ed4c2d36b9dd02e77cf1b7";
const auraLocker = '0x3Fa73f1E5d8A792C80F426fc8F84FBF7Ce9bBCAC';
const AURA_BOOSTER = '0x7818A1DA7BD1E64c199029E86Ba244a9798eEE10';
const auraBoosterAbi = {
  poolLength: 'uint256:poolLength',
  poolInfo: 'function poolInfo(uint256) view returns (address lptoken, address token, address gauge, address crvRewards, address stash, bool shutdown)',
}

const templeTreasuryContract = "0x5c8898f8e0f9468d4a677887bc03ee2659321012";
const FRAX = ADDRESSES.ethereum.FRAX;
const FXS = ADDRESSES.ethereum.FXS;
const CVX_FXS = ADDRESSES.ethereum.cvxFXS;
const AURA = '0xC0c293ce456fF0ED870ADd98a0828Dd4d2903DBF'
const TEMPLE_DENDEND1 = '0x8A5058100E60e8F7C42305eb505B12785bbA3BcA';
const TEMPLE_DENDEND2 = '0xb0D978C8Be39C119922B99f483cD8C4092f0EA56';
const FRAX_3CRV_CVX_POOL = '0xB900EF131301B307dB5eFcbed9DBb50A3e209B2e';
const FRAX_USDC_CVX_POOL = '0x963f487796d54d2f27ba6f3fbe91154ca103b199';
const FRAX_USDC_FRAX4CVX_PROXY = '0xb9CcDA67dF9606615F43C1c9AAEbB539A3635e10';

const tokensAndOwners = [
  [FRAX, TEMPLE_DENDEND1],
  [FRAX, TEMPLE_DENDEND2],
  [FXS, templeTreasuryContract],
  [FXS, FRAX_USDC_FRAX4CVX_PROXY],
  [CVX_FXS, templeTreasuryContract],
]

async function treasuryTvl(api) {
  await sumTokens2({ api, tokensAndOwners });
  await getCvxPoolValue({ api, pool: FRAX_3CRV_CVX_POOL, owner: templeTreasuryContract });
  await getCvxProxyVaultValue({ api, pool: FRAX_USDC_CVX_POOL, vault: FRAX_USDC_FRAX4CVX_PROXY });

  const auraLockerDetails = await api.call({ target: auraLocker, params: [temepleGnosisAddress], abi: abi.balances });
  api.add(AURA, auraLockerDetails.locked);
  await sumTokens2({ api, owner: temepleGnosisAddress, resolveUniV3: true, })
  await addAuraStakedPositions(api)

  return sumTokens2({ api, owner: temepleGnosisAddress, tokens: [
    '0x3835a58ca93cdb5f912519ad366826ac9a752510',
    '0xfb6b1c1a1ea5618b3cfc20f81a11a97e930fa46b',
    '0x173063a30e095313eee39411f07e95a8a806014e',
  ], permitFailure: true })
}

async function addAuraStakedPositions(api) {
  let poolLength
  try {
    poolLength = Number(await api.call({ target: AURA_BOOSTER, abi: auraBoosterAbi.poolLength }))
  } catch (e) {
    return
  }
  if (!poolLength) return
  const poolInfos = await api.multiCall({
    calls: Array.from({ length: poolLength }, (_, pid) => ({ target: AURA_BOOSTER, params: [pid] })),
    abi: auraBoosterAbi.poolInfo,
    permitFailure: true,
  })
  const pools = poolInfos.filter(pool => pool && pool.crvRewards)
  const balances = await api.multiCall({
    calls: pools.map(pool => ({ target: pool.crvRewards, params: [temepleGnosisAddress] })),
    abi: 'erc20:balanceOf',
    permitFailure: true,
  })
  for (let i = 0; i < pools.length; i++) {
    const balance = balances[i]
    if (!balance || BigInt(balance) === 0n) continue
    await addAuraUnderlying(api, pools[i].lptoken, balance)
  }
}

async function addAuraUnderlying(api, token, balance) {
  let poolId, vault
  try {
    ;[poolId, vault] = await api.batchCall([
      { target: token, abi: 'function getPoolId() view returns (bytes32)' },
      { target: token, abi: 'address:getVault' },
    ])
  } catch (e) {
    api.add(token, balance)
    return
  }
  if (!poolId || !vault) {
    api.add(token, balance)
    return
  }
  let tokens, poolBalances
  try {
    ;[tokens, poolBalances] = await api.call({
      target: vault,
      abi: 'function getPoolTokens(bytes32) view returns (address[], uint256[], uint256)',
      params: poolId,
    })
  } catch (e) {
    api.add(token, balance)
    return
  }
  const selfIndex = tokens.findIndex(t => t.toLowerCase() === token.toLowerCase())
  if (selfIndex === -1) {
    api.add(token, balance)
    return
  }
  let totalSupply
  try {
    totalSupply = BigInt(await api.call({ target: token, abi: 'erc20:totalSupply' }))
  } catch (e) {
    api.add(token, balance)
    return
  }
  const circulatingSupply = totalSupply - BigInt(poolBalances[selfIndex])
  if (circulatingSupply <= 0n) return
  const userBalance = BigInt(balance)
  for (let i = 0; i < tokens.length; i++) {
    if (i === selfIndex) continue
    const share = (userBalance * BigInt(poolBalances[i])) / circulatingSupply
    if (share > 0n) api.add(tokens[i], share.toString())
  }
}

async function getCvxPoolValue({ api, owner, pool }) {
  const poolBalance = await api.call({ target: pool, params: [owner], abi: 'erc20:balanceOf' })
  const stakingToken = await api.call({ target: pool, abi: abi.stakingToken })
  const operator = await api.call({ target: stakingToken, abi: abi.operator })
  await setPoolInfo(operator)
  const ourPoolInfo = poolInfos[operator].find(i => JSON.stringify(i).indexOf(stakingToken) > -1)
  const crvToken = ourPoolInfo.lptoken
  api.add(crvToken, poolBalance)
  async function setPoolInfo(operator) {
    if (poolInfos[operator])  return;
    poolInfos[operator] = await api.fetchList({ target: operator, lengthAbi: abi.poolLength, itemAbi: abi.poolInfo })
  }
}

async function getCvxProxyVaultValue({ api, pool, vault }) {
  const stakingToken = await api.call({ target: pool, abi: abi.stakingToken })
  const unwrappedToken = await api.call({ target: stakingToken, abi: abi.curveToken })
  const lpTokenBalance = await api.call({ target: stakingToken, params: [vault], abi: abi.totalBalanceOf })
  api.add(unwrappedToken, lpTokenBalance);
}

module.exports = {
  doublecounted: true,
  misrepresentedTokens: true,
  ethereum: {
    staking: staking(templeStakingContract, TEMPLE),
    pool2: pool2(templePool2Contract, TEMPLE_FRAX_LP),
    tvl: treasuryTvl,
  },
  methodology:
    "Counts TVL through TempleTreasury contract, locked LP in Convex and Aura",
  // hallmarks:[
  //     ['2022-10-11', "Exploit $2M"],
  //   ], 
};
