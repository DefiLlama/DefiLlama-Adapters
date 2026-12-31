const ADDRESSES = require('../helper/coreAssets.json')
const { invokeViewFunction } = require('../helper/chain/supra')
const { uniV3Export } = require('../helper/uniswapV3')

// HELLO DEX: concentrated-liquidity pools on Ethereum, BNB Chain, Base and Supra. https://app.hellotrade.fun
const HELLO_SUPRA = '0x93cc6143f53b3bea6aa8a95691fc7af8a505e22a4c7929f2188c7d21ecb7bb64'
const PAGE = 100
// fungible assets the pools hold -> the coin type DefiLlama prices them by
const FA_TO_COIN = {
  '0xa': ADDRESSES.supra.SUPRA,
  '0xbb3c1ca1ef67b1a994f2463978695c7bf890710182f75edef05ad08490be3658': ADDRESSES.supra.dexUSDC,
}

const view = (fn, args = []) => invokeViewFunction(`${HELLO_SUPRA}::pool::${fn}`, [], args)

async function supraTvl(api) {
  const [count] = await view('pool_count')
  for (let start = 0; start < Number(count); start += PAGE) {
    const [pools] = await view('pools', [String(start), String(PAGE)])
    for (const pool of pools) {
      const [token0, token1] = await view('pool_info', [pool])
      const reserves = await view('reserves', [pool])
      ;[token0, token1].forEach((token, i) => api.add(FA_TO_COIN[token.inner] || token.inner, reserves[i]))
    }
  }
}

const evm = uniV3Export({
  ethereum: { factory: '0x26AaA70d55fD0988Eb9528884c5cD90c95AE0FdF', fromBlock: 23123679 },
  base: { factory: '0x044963D0eA07aCCf3c4349a72811a42ACc2369d1', fromBlock: 34067682 },
})

// BNB Chain has two live factories with the same pool contracts
const bsc = [
  { factory: '0x0F9823775b670Bd123A6369DE2a6E8B30341FdAE', fromBlock: 59040304 },
  { factory: '0x10a572C329cff36Ac61319C0b2fDab17dd43520B', fromBlock: 140615419 },
].map((config) => uniV3Export({ bsc: config }).bsc.tvl)

async function bscTvl(api) {
  for (const tvl of bsc) await tvl(api)
  return api.getBalances()
}

module.exports = {
  timetravel: false, // the Supra pools are read at their current state
  methodology: 'TVL is the tokens held by every HELLO DEX pool. On Ethereum, BNB Chain and Base the pools come from the factories\' PoolCreated events; on Supra from the pool::pools view, with balances from pool::reserves.',
  ...evm,
  bsc: { tvl: bscTvl },
  supra: { tvl: supraTvl },
}
