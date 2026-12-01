// Comfy (comfy.fun): token launchpad on 0G.
//
// Comfy runs its own PancakeSwap Infinity deployment on 0G. Every pool lives in
// a singleton CLPoolManager, and all pool funds are held by one Vault. The
// CLPoolManager is the only app registered on that Vault, so
// reservesOfApp(poolManager, token) is exactly the liquidity in Comfy pools:
//   - launched tokens paired with native 0G (launch liquidity is locked)
//   - the iAI/0G and USDZ/0G pools listed under comfy.fun/docs/trading/pools
// Launched tokens have no price, so only the quote side is counted:
// native 0G, iAI and USDZ.

const ADDRESSES = require('../helper/coreAssets.json')

const VAULT = '0x5809c1fF809CFC6fcA8518016CdffA8339BA2a3A'
const POOL_MANAGER = '0xAabD31f24914B48dAEA998e69683225E289d08b0' // CLPoolManager
const TOKENS = [
  ADDRESSES.null, // native 0G
  '0xc77fbd3824cc68e612b26114d176879addc29463', // iAI
  '0xd4d54bd7379e799417563b1bb42426c9bd4ccb2a', // USDZ
]

async function tvl(api) {
  const reserves = await api.multiCall({
    target: VAULT,
    abi: 'function reservesOfApp(address app, address currency) view returns (uint256)',
    calls: TOKENS.map((token) => ({ params: [POOL_MANAGER, token] })),
  })
  api.add(TOKENS, reserves)
}

module.exports = {
  methodology:
    'TVL is the liquidity in Comfy pools, read on-chain as reservesOfApp(CLPoolManager, token) ' +
    'on the Vault of Comfy\'s own PancakeSwap Infinity deployment on 0G. It counts native 0G, ' +
    'iAI and USDZ. Tokens launched on Comfy are not counted.',
  start: 1790588777, // 2026-09-28, CLPoolManager deployed at 0G block 45552804
  '0g': { tvl },
}
