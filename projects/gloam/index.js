const ADDRESSES = require('../helper/coreAssets.json')
const { getLogs2 } = require('../helper/cache/getLogs')
const { sumTokens2 } = require('../helper/unwrapLPs')

// Gloam's vaults (ShieldPoolPayments). On 8-9 December 2026 every chain moved to a post-quantum vault: the same
// vault code, checking hash-based proofs. Notes made before the move stay in the original vault until their owner
// moves them across (GloamVaultMigrate) or cashes out, so both vaults are counted.
// Addresses and deploy blocks: https://github.com/gloamtrade/gloam/blob/main/contracts/deployments/pq-plan.json
// (pqVault, pqDeployBlock, oldVault); every address is also listed at https://www.gloam.trade/verify#contracts
const VAULT = '0x39e28cde55cab798874746ac52cb4b5cc99a0194' // original vault on Robinhood Chain, Tempo, Base and Ethereum
const VAULT_2 = '0x89d3042390204f57b8b4f8949d3c2203e4002164' // original vault on Elysium and BNB Chain

const BDX_BSC = '0x9d10a1ec41fe7878429bb457e31f9b050d38c633'
const GLOAM = '0xdcd885f5c60b3ad49f6d58718696417314e8724d'
const OUSD = '0x20c0000000000000000000006a37da5c996874be'
const KNTQ = '0xe45a355d9e9cad2ad85f2d03e3ee3102a036acf0'
const CLOAK = '0x5ded55d1b995088658fd9cd7c4df7d7005a8d877'

// [vault, deploy block], original vault first
const vaults = {
  robinhood: [[VAULT, 94194599], ['0xc62c2485f9cd4485f506be5f8a897645e7cf387e', 133321069]],
  tempo: [[VAULT, 45172561], ['0x9d32c9412d7766d303f33f8188b786d0ab2d1a09', 52937341]],
  base: [[VAULT, 53109632], ['0xecba273cbece6b3b26d8f5c95c52a9685fab45c6', 67978015]],
  ethereum: [[VAULT, 26276183], ['0x0754b84232f18f6718cf4b7fc6463863a7dae51d', 26589843]],
  elysium: [[VAULT_2, 3248495], ['0x10c4b04c78c9d4713877f36f0ded13ac61f487e1', 20559329]],
  bsc: [[VAULT_2, 134431196], ['0x0fc0f7748907300c7f518ae6d5da4d501b5888a2', 138264905]],
}
const owners = (chain) => vaults[chain].map(([vault]) => vault)

// the assets each vault accepts, from its DepositLimitSet events
async function vaultAssets(api) {
  const logs = await Promise.all(vaults[api.chain].map(([target, fromBlock]) =>
    getLogs2({ api, target, eventAbi: 'event DepositLimitSet(address indexed asset, uint128 perDeposit, uint128 total)', fromBlock, extraKey: 'deposit-limit-set' })))
  return [...new Set(logs.flat().map(l => l.asset.toLowerCase()))].filter(t => t !== GLOAM)
}

const fromLogs = async (api) => sumTokens2({ api, owners: owners(api.chain), tokens: await vaultAssets(api) })
const fixed = (tokens) => async (api) => sumTokens2({ api, owners: owners(api.chain), tokens })

// $GLOAM held in the Robinhood Chain vaults, priced through its CoinGecko id (https://www.coingecko.com/en/coins/gloam)
async function gloamStaking(api) {
  const balances = await api.multiCall({ abi: 'erc20:balanceOf', target: GLOAM, calls: owners(api.chain) })
  balances.forEach(b => api.addCGToken('gloam', b / 1e18))
}

module.exports = {
  methodology: 'TVL is the tokens held by Gloam\'s vaults on Robinhood Chain, Tempo, Base, Ethereum, Elysium and BNB Chain. Each chain has two: the post-quantum vault every chain moved to on 8-9 December 2026, and the original vault, which keeps the notes made before the move until their owners move them across or cash out. On Robinhood Chain, Base and Ethereum the accepted assets are discovered from the vaults\' DepositLimitSet events. $GLOAM held in the vaults is the protocol\'s own token and is counted under staking. Gloam also runs on Solana, on Helius Privacy Rings, and on Starknet, on Starknet\'s own privacy pool (STRK20): both pools are shared with other apps, so Gloam\'s Solana and Starknet balances cannot be told apart and are not counted.',
  start: '2026-10-21',
  robinhood: {
    tvl: fromLogs,
    staking: gloamStaking,
  },
  tempo: {
    // static: the SDK's Tempo RPC rejects getLogs ranges; these are all of the vaults' DepositLimitSet assets
    tvl: fixed([ADDRESSES.tempo.pathUSD, ADDRESSES.tempo.USDC_E, ADDRESSES.tempo.USDT0, OUSD]),
  },
  base: { tvl: fromLogs },
  ethereum: { tvl: fromLogs },
  elysium: {
    // the Elysium vaults also hold native HYPE (address 0)
    tvl: fixed([ADDRESSES.null, ADDRESSES.elysium.USDC, KNTQ, CLOAK]),
  },
  bsc: {
    // the BNB Chain vaults also hold native BNB (address 0); USDT and USDC have 18 decimals here
    tvl: fixed([ADDRESSES.null, ADDRESSES.bsc.USDT, ADDRESSES.bsc.USDC, BDX_BSC]),
  },
}
