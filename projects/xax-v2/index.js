const ADDRESSES = require('../helper/coreAssets.json')
// DeFiLlama TVL adapter for XAX V2 (XAUSD ERC-4626 vault), Ethereum mainnet.
//
// TVL is the vault's NAV, the same figure the app shows. totalAssets() returns
// reportedNav: USDT in the vault plus USDT allocated to the MPC strategy, which
// is held off-chain and attested by the vault's NAV reporter. Deferred treasury
// fees are already deducted from reportedNav.

const VAULT = '0xd3dCB074C007DeB82b511E263d15966A05E6ef92'

async function tvl(api) {
  const nav = await api.call({ abi: 'uint256:totalAssets', target: VAULT })
  api.add(ADDRESSES.ethereum.USDT, nav)
}

module.exports = {
  misrepresentedTokens: true,
  methodology:
    'TVL is the XAUSD vault NAV from totalAssets(): USDT held by the vault plus USDT allocated ' +
    'to the MPC strategy. Strategy funds are held off-chain and their value is attested ' +
    'onchain by the vault NAV reporter. Deferred treasury fees are already excluded from NAV.',
  start: '2026-08-21', // V2 mainnet deploy block 25802758
  ethereum: { tvl },
}
