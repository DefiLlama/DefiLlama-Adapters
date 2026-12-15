// Nostra Chain (nostra.sh): a post-quantum proof-of-work blockchain. Not the Nostra lending protocol on Starknet (NSTR).
// Its bridge is one way: $NOSTRA on Robinhood Chain is locked for good in the vault (no function ever sends it out),
// and every 2 $NOSTRA become 1 coin on the Nostra mainnet, paid from the chain's fixed reserve once independent
// post-quantum signers sign the lock.
//   staking: $NOSTRA held by the vault. It is the project's own token, so it is staking, not TVL. Reads 0 until the
//            vault opens (it opens only after an outside review).
//   pool2:   the NOSTRA/ETH Uniswap v4 pool on Robinhood Chain.
const { addUniV4PoolReserves, chainConfig } = require('../helper/uniswapV4')

const VAULT = '0xd1E40E2Fc8Fdf4E27Fc11591E80c24927125EFc0' // NostraBridgeVault
const NOSTRA = '0xe3a0Ab7b487d1C3f7c60A18DD14eeEAFD42F4F77' // $NOSTRA, 18 decimals
const NOSTRA_GECKO_ID = 'nostra-2'
// NOSTRA/ETH: currency0 native ETH, currency1 $NOSTRA, tick spacing 200 (PoolManager Initialize log, block 132535320)
const POOL = {
  id: '0x2ca696f4649d40aa06965ebb193e6d27e4003fd4ce0eea6b8bd253a6ed4c1c96',
  token0: '0x0000000000000000000000000000000000000000',
  token1: NOSTRA,
  spacing: 200,
}

// $NOSTRA has a CoinGecko price but none for its Robinhood Chain address: count it through the CoinGecko id.
function nostraAsGecko(api) {
  const key = Object.keys(api.getBalances()).find((k) => k.toLowerCase().endsWith(NOSTRA.toLowerCase()))
  if (!key) return
  const raw = api.getBalances()[key]
  api.removeTokenBalance(NOSTRA)
  api.addCGToken(NOSTRA_GECKO_ID, Number(raw) / 1e18)
}

async function staking(api) {
  const balance = await api.call({ target: NOSTRA, abi: 'erc20:balanceOf', params: [VAULT] })
  api.addCGToken(NOSTRA_GECKO_ID, balance / 1e18)
}

async function pool2(api) {
  await addUniV4PoolReserves({ api, pools: [POOL], stateView: chainConfig.robinhood.stateView })
  nostraAsGecko(api)
}

module.exports = {
  methodology: 'Staking: $NOSTRA held by the Nostra bridge vault on Robinhood Chain (one way: locked $NOSTRA never leaves it); it is the project\'s own token, so it is not counted as TVL. Pool2: the NOSTRA/ETH Uniswap v4 pool on Robinhood Chain, read from the pool\'s ticks and price on chain.',
  start: '2026-12-07', // the NOSTRA/ETH pool was made in block 132535320 on Robinhood Chain (7 Dec 2026)
  robinhood: {
    tvl: () => ({}),
    staking,
    pool2,
  },
}
