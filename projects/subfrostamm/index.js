const { getHeight, simulate, multiSimulate, readU128, readAlkaneId } = require('../helper/chain/alkanes')
const { transformDexBalances } = require('../helper/portedTokens')

// SUBFROSTAMM factory (proxy). Pools are created through it, and it keeps the list of every pool.
const FACTORY = '4:333052'
const FRBTC = '32:0'
const GET_ALL_POOLS = 3   // factory: u128 count, then count x (u128 block, u128 tx)
const POOL_DETAILS = 999  // pool: token0 id, token1 id, reserve0, reserve1, LP supply, name, fee fields

async function tvl(api) {
  // Pin every read to one indexed height so all pools come from the same state.
  const height = await getHeight()

  const list = await simulate({ target: FACTORY, inputs: [GET_ALL_POOLS], height })
  const count = Number(readU128(list, 0))
  const pools = []
  for (let i = 0; i < count; i++) pools.push(readAlkaneId(list, 16 + 32 * i))

  const details = await multiSimulate({ calls: pools.map(target => ({ target, inputs: [POOL_DETAILS] })), height })

  const data = details.map(d => ({
    token0: readAlkaneId(d, 0),
    token1: readAlkaneId(d, 32),
    token0Bal: readU128(d, 64).toString(),
    token1Bal: readU128(d, 80).toString(),
  }))

  // frBTC (32:0, 8 decimals) is the core asset; tokens paired with it are valued from that pool's
  // reserves (capped by restrictTokenRatio). Report the frBTC-denominated total as BTC on bitcoin.
  const balances = transformDexBalances({
    chain: 'bitcoin',
    data,
    coreTokens: new Set([FRBTC]),
  })
  if (balances[FRBTC]) api.addCGToken('bitcoin', Number(balances[FRBTC]) / 1e8)
}

module.exports = {
  timetravel: false,
  doublecounted: true,
  start: '2026-09-20', // block 967842, the first height where a factory pool holds reserves
  methodology: 'TVL is the liquidity in every pool of the SUBFROSTAMM factory (4:333052) on Alkanes, the smart-contract metaprotocol on Bitcoin. Pools are listed with the factory view GetAllPools (opcode 3), and each pool\'s two tokens and reserves are read with its PoolDetails view (opcode 999), all at one indexed height on a public Alkanes JSON-RPC (any alkanes-rs node answers the same calls). frBTC (32:0) is valued as BTC, and other tokens are valued through their pools against frBTC. Flagged as doublecounted because the frBTC in these pools is backed by BTC already counted under the SUBFROST listing on Bitcoin.',
  bitcoin: { tvl },
}
