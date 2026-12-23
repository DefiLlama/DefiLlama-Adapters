const ADDRESSES = require('../helper/coreAssets.json')
const sdk = require('@defillama/sdk');
const { get } = require('../helper/http');

const wethAddress = ADDRESSES.ethereum.WETH

async function ethereum(api) {
  const totalSupply = await api.call({ target: '0x9559Aaa82d9649C7A7b220E7c461d2E74c9a3593', abi: 'uint256:totalSupply' });
  const rate = await api.call({ target: '0x9559Aaa82d9649C7A7b220E7c461d2E74c9a3593', abi: 'uint256:getExchangeRate' });
  return {
    [wethAddress]: (totalSupply * rate) / 1e18
  }
}

const chainToParams = {
  bsc: ["RBNB", "binancecoin"],
  polygon: ["RMATIC", "matic-network"],
  polkadot: ["RDOT", "polkadot"],
  kusama: ["RKSM", "kusama"],
  solana: ["RSOL", "solana"],
  cosmos: ["RATOM", "cosmos"],
  carbon: ["RSWTH", "switcheo"],
  chihuahua: ["RHUAHUA", "chihuahua-token"],
  irisnet: ["RIRIS", "iris-network"]
}

// The API is best effort: its figures have not moved since 2026-04-28 and its TLS certificate expired on 2026-12-03.
// A failure here must not take down the on-chain rETH leg (~97% of the TVL), so these legs count as 0 until the API answers again.
let stakeList
function getStakeList() {
  if (!stakeList) stakeList = get(API).then(({ data: { currentStake } }) => currentStake).catch((e) => {
    sdk.log('stafi: stake list API failed, API based legs count as 0', e?.message ?? e)
    return []
  })
  return stakeList
}

function getTvlFunction(token, cgId) {
  return async api => {
    const currentStake = await getStakeList()
    api.addCGToken(cgId, Number(currentStake.find(r => r.rsymbol === token)?.stakeAmount ?? 0))
    return api.getBalances()
  }
}

const API = "https://rtoken-api.stafi.io/stafi/v1/partnerapi/rtoken/getstakelist" // partner-api.stafi.io no longer resolves
function chainTvl(chain) {
  const [token, cgId] = chainToParams[chain]
  return getTvlFunction(token, cgId)
}

module.exports = {
  ethereum: {
    tvl: sdk.util.sumChainTvls([chainTvl('polygon'), ethereum]),
    staking: getTvlFunction("RFIS", "stafi")
  },
  bsc: {
    tvl: chainTvl('bsc')
  },/*
  polygon: {
    tvl: chainTvl('polygon') //exported along with ethereum tvl since MATIC's are staked on the Ethereum Mainnet
  },*/
  cosmos: {
    tvl: sdk.util.sumChainTvls([chainTvl('cosmos'), chainTvl('carbon'), chainTvl('chihuahua'), chainTvl('irisnet')])
  },
  solana: {
    tvl: chainTvl('solana')
  },
  stafi: {
    tvl: sdk.util.sumChainTvls([chainTvl('polkadot'), chainTvl('kusama')])
  }
}
