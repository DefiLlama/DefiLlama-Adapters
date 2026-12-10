const ADDRESSES = require('../helper/coreAssets.json')

const USDC = ADDRESSES.hyperliquid.USDC
// Tide vault (EarnTiersVaultV4). Each tier's value is the USDC the vault holds for it plus the USDC booked to that tier's
// delta-neutral hedge account (CarryBasketHedgeV3, 0xA0d370ecD7907e4959Add6f99b8B01EF348E8e66), which trades on HyperCore.
const TIDE_VAULT = '0x722aB72d396CC4d8772325369e3a2FA7f3aD6c2C'
const TIERS = [0, 1, 2]

async function tvl(api) {
  const values = await api.multiCall({ target: TIDE_VAULT, abi: 'function tierValue(uint8) view returns (uint256)', calls: TIERS })
  api.add(USDC, values)
}

module.exports = {
  methodology: 'TVL is the value each tier of the Tide vault reports on chain: USDC held by the vault plus USDC booked to the delta-neutral hedge account on HyperCore.',
  hyperliquid: { tvl },
}
