const ADDRESSES = require('../helper/coreAssets.json')

const AVKBTC = '0x8c4774fC52477fE4bDB46a5189bFeccA64BAD5f2' // 18 decimals
const KBTC = ADDRESSES.ink.KBTC // 8 decimals

// avkBTC is minted and redeemed 1:1 against kBTC on Ink. savkBTC (staked) is an
// ERC-4626 vault of avkBTC, and avkBTCx (junior tranche) deposits are kept as
// avkBTC, so avkBTC's supply already covers both.
async function tvl(api) {
  const supply = await api.call({ abi: 'erc20:totalSupply', target: AVKBTC })
  api.add(KBTC, BigInt(supply) / 10n ** 10n)
}

module.exports = {
  methodology: 'avkBTC is minted and redeemed 1:1 against kBTC on Ink. TVL is avkBTC\'s totalSupply, valued as kBTC. savkBTC (staked) and avkBTCx (junior) deposits are held as avkBTC, so they are included without being counted twice.',
  timetravel: true,
  doublecounted: true,
  ink: { tvl },
}
