// Bucket Shop: Drip vaults. Each vault is an ERC-20 share over one Uniswap
// concentrated-liquidity position. TVL = tokens in the position + idle tokens in the vault.
const ADDRESSES = require('../helper/coreAssets.json')

const abi = {
  positionAmounts: 'function positionAmounts() view returns (uint256 a0, uint256 a1)',
  idle: 'function idle() view returns (uint256 bal0, uint256 bal1)',
}

const config = {
  robinhood: {
    vaults: [
      '0x2e37700d799de0e40de6e02f0d9f3108f27eb352', // Drip NVDA
      '0x38cc00e661abff0754aab630e20ccbb68bd99746', // Drip AAPL
      '0x6247fff6e5545826a165793dbbcc00e1225479e9', // Drip SPCX
      '0x1ec9c5c22a888092bb2e32b141a4af315234af04', // Drip ANT
    ],
    // Drip BUCKET: Uniswap v4, native ETH / BUCKET (own token, reported as pool2)
    pool2: [{
      vault: '0xa9df4286a0e29c2a2d3321dfd1bbf7d9371ca841',
      token0: ADDRESSES.null,
      token1: '0xbc9E7b1c5C0081f4aE85e71eC95703d3dEC9ffaD',
    }],
  },
  base: { vaults: ['0xfcbf4458cd001aa3268e361f7955123044f5aad4'] },     // Drip VVV
  unichain: { vaults: ['0x734f85d78babbfb6030193f13f60b5bc34288bc1'] }, // Drip HYPE
}

async function addVaults(api, vaults, token0s, token1s) {
  const [pos, idle] = await Promise.all([
    api.multiCall({ abi: abi.positionAmounts, calls: vaults }),
    api.multiCall({ abi: abi.idle, calls: vaults }),
  ])
  vaults.forEach((_, i) => {
    api.add(token0s[i], pos[i].a0)
    api.add(token1s[i], pos[i].a1)
    api.add(token0s[i], idle[i].bal0)
    api.add(token1s[i], idle[i].bal1)
  })
}

async function tvl(api) {
  const { vaults } = config[api.chain]
  const [token0s, token1s] = await Promise.all([
    api.multiCall({ abi: 'address:token0', calls: vaults }),
    api.multiCall({ abi: 'address:token1', calls: vaults }),
  ])
  await addVaults(api, vaults, token0s, token1s)
}

async function pool2(api) {
  const list = config[api.chain].pool2
  await addVaults(api, list.map(v => v.vault), list.map(v => v.token0), list.map(v => v.token1))
}

module.exports = {
  doublecounted: true, // the liquidity sits in Uniswap pools
  methodology: 'Tokens held by each Drip vault: its Uniswap liquidity position plus idle balances. The BUCKET/ETH vault is reported as pool2.',
  robinhood: { tvl, pool2 },
  base: { tvl },
  unichain: { tvl },
}
