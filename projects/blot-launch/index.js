const { getLogs2 } = require('../helper/cache/getLogs')

// Blot Launch (https://blot.wtf/launch): Blot's launchpad on Ink. Every coin gets its own 1% Uniswap V3 or BlotSwap V3 pool, and
// its whole supply goes in there as positions that are locked in the Locker for good. No bonding curve, no migration.
// Contracts: https://blot.wtf/docs/integrations
const LAUNCHPAD = '0x951e1e67bd02ea59a75146A5B35Dca3dfA8dC197'
const FROM_BLOCK = 64679000
const launchedAbi = 'event Launched(address indexed coin, address indexed maker, address indexed pair, uint8 exchange, address pool, int24 startTick, uint256 firstBuy, uint256[] ids)'

async function tvl(api) {
  const launches = await getLogs2({ api, target: LAUNCHPAD, eventAbi: launchedAbi, fromBlock: FROM_BLOCK })
  const coins = new Set(launches.map(({ coin }) => coin.toLowerCase()))
  // Only the token a coin trades against is counted: the other side is the coin's own supply, put there at launch.
  // A coin can also trade against another launched coin, which is skipped for the same reason.
  const ownerTokens = launches
    .filter(({ pair }) => !coins.has(pair.toLowerCase()))
    .map(({ pair, pool }) => [[pair], pool])
  return api.sumTokens({ ownerTokens })
}

module.exports = {
  doublecounted: true, // the pools sit on Uniswap V3 and BlotSwap V3, which count them too
  start: '2026-12-25',
  methodology: 'Value of the tokens that coins launched on Blot trade against, held in the Uniswap V3 and BlotSwap V3 pools where each coin\'s supply is locked. Pools are discovered from the launchpad\'s Launched events. The launched coins themselves are not counted.',
  ink: { tvl },
}
