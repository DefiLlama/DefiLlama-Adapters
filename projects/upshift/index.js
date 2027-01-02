const { PublicKey } = require('@solana/web3.js');
const sui = require('../helper/chain/sui');
const { getMultipleAccounts } = require('../helper/solana');
const { callSoroban } = require('../helper/chain/stellar');
const { getConfig } = require('../helper/cache');

const vaultsApiEndpoint = "https://api.augustdigital.io/api/v1/tokenized_vault?load_subaccounts=false&load_snapshots=false";
// Chain ID to chain name mapping
const chainIdToName = {
  1: 'ethereum',
  56: 'bsc',
  8453: 'base',
  43114: 'avax',
  999: 'hyperliquid',
  143: 'monad',
  9745: 'plasma',
  14: 'flare',
  31612: "mezo",
  57073: "ink",
  25363: "fluent",
  4114: "citrea"
};

// Solana vaults are not in chainIdToName: they are Anchor accounts, not EVM
// contracts, and are read via the program below rather than erc4626Sum.
const SOLANA_CHAIN_ID = -1;
const SOLANA_VAULT_PROGRAM = 'up12bytoZBmwofqsySf2uqKQ7zpfeKiAWwfvqzJjtRt';

// VaultState layout: 8-byte Anchor discriminator, 5 pubkeys, u32 withdrawal_fee,
// then local_aum and deployed_aum. total assets = local + deployed, mirroring
// ERC4626 totalAssets (idle balance plus capital deployed to strategies).
const VAULT_STATE_DISCRIMINATOR = Buffer.from([228, 196, 82, 165, 98, 210, 235, 152]);
const DEPOSIT_MINT_OFFSET = 8 + 32 * 3;
const LOCAL_AUM_OFFSET = 8 + 32 * 5 + 4;
const DEPLOYED_AUM_OFFSET = LOCAL_AUM_OFFSET + 8;
const MIN_VAULT_STATE_LEN = DEPLOYED_AUM_OFFSET + 8;

// Sui vaults, listed by the API under chain -2. Upshift Sui vaults hold
// idle + deployed_aum, less the fees owed to the curator (the contract's
// vault::net_assets). Objects without that layout are not Upshift vaults and
// are skipped rather than guessed at.
const SUI_CHAIN_ID = -2;
// Balances render as a string or as { value } depending on the RPC path.
const suiU64 = (v) => BigInt(v !== null && typeof v === 'object' ? v.value : v);

// Stellar (Soroban) vaults — tokenized vaults (OZ FungibleVault), listed by the
// API under chain -3. total_assets() = idle balance + strategy balances + deployed
// capital; query_asset() returns the underlying token's Soroban contract address,
// which DefiLlama prices directly (the USDC/XLM SACs are already in coreAssets).
const STELLAR_CHAIN_ID = -3;

// V1 vault types (ERC4626 compatible)
const v1VaultTypes = ['tokenizedVault', 'lendingPool'];
// V2 vault types (multiAssetVault)
const v2VaultTypes = ['multiAssetVault'];
// The API marks a vault `closed` once it stops taking deposits, but depositors'
// assets can remain in the contract long after (for example the Neutrl and
// Fluent pre-deposit vaults), so closed vaults still hold TVL.
const countedVaultStatuses = ['active', 'closed'];

// Fetch vaults from API and organize by chain and type
async function getVaultsConfig() {
  const vaults = await getConfig('upshift/vaults', vaultsApiEndpoint);
  
  const config = {};
  const v2Vaults = {};
  
  for (const vault of vaults) {
    if (!countedVaultStatuses.includes(vault.status)) continue;
    // Wrapper vaults deposit into another Upshift vault (underlying_vault_address),
    // so their assets are already counted in that underlying vault's TVL.
    if (vault.underlying_vault_address) continue;
    
    const chainName = chainIdToName[vault.chain];
    if (!chainName) continue; // Skip unsupported chains
    
    const address = vault.address;
    const internalType = vault.internal_type;
    
    // Categorize as v1 or v2 based on internal_type
    if (v1VaultTypes.includes(internalType)) {
      if (!config[chainName]) config[chainName] = [];
      config[chainName].push(address);
    } else if (v2VaultTypes.includes(internalType)) {
      if (!v2Vaults[chainName]) v2Vaults[chainName] = [];
      v2Vaults[chainName].push(address);
    }
  }
  
  return { config, v2Vaults };
}



// Custom function to handle v2 vaults with getTotalAssets
async function sumV2Vaults(api, vaults) {
  const assets = await api.multiCall({ abi: "address:asset", calls: vaults })
  const totalAssets = await api.multiCall({ abi: "uint256:getTotalAssets", calls: vaults })

  api.addTokens(assets, totalAssets)
}

// Solana vaults expose their balances through the VaultState account rather than
// an ERC4626 interface, so they are decoded directly instead of via multiCall.
const solanaVaultsTvl = async (api) => {
  const vaults = await getConfig('upshift/vaults', vaultsApiEndpoint);
  const addresses = vaults
    .filter(v => countedVaultStatuses.includes(v.status) && v.chain === SOLANA_CHAIN_ID && !v.underlying_vault_address)
    .map(v => v.address);
  if (!addresses.length) return;

  const accounts = await getMultipleAccounts(addresses);
  for (const account of accounts) {
    if (!account?.data) continue;
    const data = account.data;
    if (!VAULT_STATE_DISCRIMINATOR.equals(data.subarray(0, 8))) continue;
    if (account.owner?.toString() !== SOLANA_VAULT_PROGRAM) continue;
    // A truncated account would make readBigUInt64LE throw and take the whole
    // chain's TVL to zero, so skip it rather than trusting the discriminator alone.
    if (data.length < MIN_VAULT_STATE_LEN) continue;

    const mint = new PublicKey(data.subarray(DEPOSIT_MINT_OFFSET, DEPOSIT_MINT_OFFSET + 32)).toString();
    const total = data.readBigUInt64LE(LOCAL_AUM_OFFSET) + data.readBigUInt64LE(DEPLOYED_AUM_OFFSET);
    if (total > 0n) api.add(mint, total.toString());
  }
}

const suiVaultsTvl = async (api) => {
  const vaults = await getConfig('upshift/vaults', vaultsApiEndpoint);
  if (!Array.isArray(vaults)) throw new Error('upshift: vault list unavailable');
  const addresses = vaults
    .filter(v => countedVaultStatuses.includes(v.status) && v.chain === SUI_CHAIN_ID && !v.underlying_vault_address)
    .filter(v => !/\b(staging|test)\b/i.test(v.vault_name ?? ''))
    .map(v => v.address);
  if (!addresses.length) return;

  const vaultObjects = await sui.getObjects(addresses);
  for (const vault of vaultObjects) {
    const fields = vault?.fields;
    if (!fields || fields.idle === undefined || fields.deployed_aum === undefined) continue;
    const depositCoinType = vault.type.split('<')[1].split(',')[0].trim();
    const netAssets = suiU64(fields.idle) + suiU64(fields.deployed_aum) - suiU64(fields.total_collectable_fees ?? 0);
    if (netAssets > 0n) api.add(depositCoinType, netAssets.toString());
  }
}

const stellarVaultsTvl = async (api) => {
  const vaults = await getConfig('upshift/vaults', vaultsApiEndpoint);
  // getConfig falls back to the cache on fetch failure, and a cache miss yields {}.
  // Throw instead of reporting zero Stellar TVL.
  if (!Array.isArray(vaults)) throw new Error('upshift: vault list unavailable');
  const addresses = vaults
    .filter(v => countedVaultStatuses.includes(v.status) && v.chain === STELLAR_CHAIN_ID && !v.underlying_vault_address)
    .filter(v => !/staging/i.test(v.vault_name ?? ''))
    .map(v => v.address);

  for (const vault of addresses) {
    const asset = await callSoroban(vault, 'query_asset')
    const totalAssets = await callSoroban(vault, 'total_assets')
    api.add(asset, totalAssets.toString())
  }
}

// Create a TVL function factory that fetches vault config
function createTvlFunction(chainName) {
  return async (api) => {
    const vaultsConfig = await getVaultsConfig();
    if (!vaultsConfig) return api.getBalances();
    
    const { config = {}, v2Vaults = {} } = vaultsConfig;
    
    // Handle ERC4626 vaults (v1) if they exist for this chain
    if (config[chainName]) {
      await api.erc4626Sum({ calls: config[chainName], isOG4626: true })
    }
    
    // Handle v2 vaults if they exist for this chain
    if (v2Vaults[chainName]) {
      await sumV2Vaults(api, v2Vaults[chainName])
    }
    
    return api.getBalances()
  }
}

// Get all supported chain names from the mapping
const supportedChains = Object.values(chainIdToName);

module.exports = {
  doublecounted: true,
  // Stellar/Sui paths read current on-chain state (Soroban simulateTransaction
  // has no historical mode), so disable time-travel backfill for the adapter.
  timetravel: false,
  methodology: "TVL is the sum of tokens deposited in erc4626 vaults",
}

// Initialize all supported chains (config will be fetched lazily when TVL is called)
supportedChains.forEach(chain => {
  module.exports[chain] = {
    tvl: createTvlFunction(chain)
  }
});

module.exports.sui = {
  tvl: suiVaultsTvl,
}

module.exports.stellar = {
  tvl: stellarVaultsTvl,
}

module.exports.solana = {
  tvl: solanaVaultsTvl,
}
