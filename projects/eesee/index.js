const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokensExport } = require('../helper/sumTokens')

const config = {
  bsc: {
    token: '0x491e6de43b55c8eae702edc263e32339da42f58c',
    pools: [
      '0xf88281c14c1d82e17123bd8f01261bd4aa241ac0',
      '0x2817453e6e9847aa86a4d0adb83e3327f29d88e1',
      '0x0a699a82b72f6dbd7eb51457457a404929515368',
      '0x2116954287e0fd5ff8044917c8a85dedcca9802c',
      '0x361b90609fc4e6e36e88d5f15e387469fd897ca6',
      '0xf9128310d9cc647f39cbb1761b2a4f33a6534bbc',
    ],
  },
  ethereum: {
    token: '0x908ddb096bfb3acb19e2280aad858186ea4935c4',
    pools: [
      '0x944ab1961abbcdae387b94114ae93830d137c25c',
      '0x3d374c2e1fe5b228a11ee861e1dc823d18680c54',
      '0x5a3da96bdbbde08eab6f963e74a77c44506e5460',
      '0x514e76ca58d66223f183281ba41fad6381c31c7a',
      '0xa3d7eeecb2a9e5cbef29241278bf1090bb0d3bb1',
      '0x3089c63b11f5d29bdbb585e19c16de0479d4b048',
    ],
  },
}

function staking({ token, pools }) {
  return async (api) => {
    const tokens = await api.multiCall({ abi: 'address:stakingToken', calls: pools })
    if (tokens.length !== pools.length || tokens.some(t => typeof t !== 'string' || t.toLowerCase() !== token))
      throw new Error('Unexpected eesee staking token configuration')

    // StakingPool.totalSupply is outstanding user principal, not an ERC20 balance.
    // Pool token balances additionally contain reward funding and other surplus.
    const amounts = await api.multiCall({ abi: 'uint256:totalSupply', calls: pools })
    if (amounts.length !== pools.length || amounts.some(v => typeof v !== 'string' || !/^\d+$/.test(v)))
      throw new Error('Incomplete or invalid eesee principal response')
    const total = amounts.reduce((sum, value) => sum + BigInt(value), 0n)
    api.add(token, total.toString())
  }
}

module.exports = {
  methodology: 'Staking counts outstanding user principal from totalSupply() across six ESE staking pools on each of BSC and Ethereum, excluding reward reserves. Ethereum balances retain their legacy token identity. Blast TVL preserves the existing USDB balance calculation.',
  bsc: { tvl: () => ({}), staking: staking(config.bsc) },
  ethereum: { tvl: () => ({}), staking: staking(config.ethereum) },
  blast: {
    tvl: sumTokensExport({
      owner: '0xa247CfF2a50dE0328a0A5bdD0C563Bd44b1a8af9',
      tokens: [ADDRESSES.blast.USDB],
    }),
  },
}
