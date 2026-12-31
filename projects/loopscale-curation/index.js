const { exponentStrategyVaultTvl } = require('../helper/curators/exponent')

// Loopscale Asset Curation's key in the vault's roles.curator
const LOOPSCALE_CURATOR = 'bs1PuRvB9rBBZkryBjADYvxc2qYh51EVW2fsb1uTiBN'

async function tvl(api) {
  const vaultCount = await exponentStrategyVaultTvl(api, [LOOPSCALE_CURATOR])
  if (!vaultCount) throw new Error('no Loopscale-curated Exponent vaults found')
}

module.exports = {
  timetravel: false,
  doublecounted: true, // vault deposits deploy into Loopscale markets and Exponent, both counted by their own adapters
  methodology:
    'TVL is the sum of AUM (idle assets plus deployed positions, denominated in each vault\'s underlying asset) across the Exponent strategy vaults whose curator role is Loopscale Asset Curation, read from the on-chain vault accounts.',
  solana: { tvl },
}
