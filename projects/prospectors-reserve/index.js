const ADDRESSES = require('../helper/coreAssets.json')
const { staking } = require('../helper/staking')

// The Prospectors' Reserve on Robinhood Chain (https://prospectorsreserve.xyz)
const FLOOR_VAULT = '0x034fF7C460E1D0EEc38416c9C4a0DAdE6Cb9dBda' // BackingVault: the USDG behind every Prospector Coin
const PROSPECT = '0x02D4F668C91D8Fc97fe2b47229C309ff7BCE55a9'    // ReserveToken ($PROSPECT)
const STAKERS = '0x4a7a4B5B0824C3205431BfD4be397a6C898F65db'     // ShopBackers ("Stake a Claim"): staked $PROSPECT

module.exports = {
  methodology: 'TVL is the USDG held by the FloorVault, which pays out its share to anyone who cashes in coins. Staking is $PROSPECT staked in Stake a Claim. USDG lent in the floor loans market is held by Morpho and counted there.',
  start: '2026-12-10',
  robinhood: {
    tvl: (api) => api.sumTokens({ owners: [FLOOR_VAULT], tokens: [ADDRESSES.robinhood.USDG] }),
    staking: staking(STAKERS, PROSPECT),
  },
}
