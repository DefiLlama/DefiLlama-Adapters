
const BOOL_KEYS = [
  'HISTORICAL',
  'LLAMA_DEBUG_MODE',
  'STORE_IN_R2',
  'IS_RUN_FROM_CUSTOM_JOB',
]

const _yek = "b523cf66-7a5a-4fe8-8d67-f604fd0492c2"  // bifrost

const DEFAULTS = {
  EVMOS_MULTICALL_CHUNK_SIZE: "3", // evmos reduced gas limit, this is a workaround to make multicall work
  SEI_BLOCK_LOW: "150023881",
  STARKNET_RPC: 'https://api.zan.top/public/starknet-mainnet',
  STARKNET_MULTICALL: '0x01a33330996310a1e3fa1df5b16c1e07f0491fdd20c441126e02613b948f0225',
  ACALA_RPC: 'https://acala-rpc.aca-api.network',
  KARURA_RPC: 'https://karura-rpc.aca-api.network',
  COVALENT_KEY: 'ckey_72cd3b74b4a048c9bc671f7c5a6',
  // SOLANA_RPC: 'https://mainnet.helius-rpc.com/?api-key=0109717a-77b4-498a-bc3c-a0b31aa1b3bf',
  SOLANA_RPC: "https://api.mainnet-beta.solana.com",
  SOON_RPC: "https://rpc.mainnet.soo.network/rpc",
  SOON_BASE_RPC: "https://rpc.soonbase.soo.network/rpc",
  SOON_BSC_RPC: "https://rpc.svmbnbmainnet.soo.network/rpc",
  ECLIPSE_RPC: 'https://mainnetbeta-rpc.eclipse.xyz',
  APTOS_RPC: 'https://fullnode.mainnet.aptoslabs.com',
  SUI_RPC: 'https://sui-rpc.publicnode.com',
  // SUI_GRAPH_RPC: 'https://sui-mainnet.mystenlabs.com/graphql',
  SUI_GRAPH_RPC: 'https://graphql.mainnet.sui.io/graphql',
  MULTIVERSX_RPC: 'https://api.multiversx.com',
  ANKR_API_KEY: '79258ce7f7ee046decc3b5292a24eb4bf7c910d7e39b691384c7ce0cfb839a01',
  SUBSCAN_API_KEY: 'ca3ba5ed1ff44b689c5f81dfc6b1644b',
  RENEC_RPC: "https://api-mainnet-beta.renec.foundation:8899/",
  FOGO_RPC: 'https://mainnet.fogo.io',
  COOKIECHAIN_RPC: 'https://rpc.cookiescan.io',
  LULO_API_KEY: '',
  TRON_RPC: 'https://api.trongrid.io',
  TRON_WALLET_RPC: 'https://api.trongrid.io',
  TRON_EVM_WHITELISTED_RPC: 'https://api.trongrid.io/jsonrpc,https://tron-rpc.publicnode.com/jsonrpc',
  MOVE_RPC: 'https://mainnet.movementnetwork.xyz',
  SUPRA_RPC: 'https://rpc-mainnet.supra.com',
  IOTA_RPC: "https://api.mainnet.iota.cafe",
  DARWINIA_RPC: "https://rpc.darwinia.network",
  MEGAETH_ARCHIVAL_RPC: 'https://megaeth.blockscout.com/api/eth-rpc',
  SHIDO_RPC: 'https://shidoscan.net/api/eth-rpc',
  ACE_RPC: 'https://explorer-endurance.fusionist.io/api/eth-rpc',
  // kubscan alone lost 10-50% of the hourly runs ("No RPCs available for bitkub"), and the dimensions runner gets 403 from it
  // and from the dataseed hosts. rpc.bitkubchain.io leads and thirdweb, a different operator, backs it up.
  BITKUB_RPC: 'https://rpc.bitkubchain.io,https://96.rpc.thirdweb.com,https://www.kubscan.com/api/eth-rpc',
  // the SDK only knows 8822.rpc.thirdweb.com for IOTA EVM, which answers 429 under load; this is the chain's own archive RPC
  IOTAEVM_RPC: 'https://json-rpc.evm.iotaledger.net,https://8822.rpc.thirdweb.com',
  REI_RPC: 'https://scan.rei.network/api/eth-rpc',
  PEPU_RPC: 'https://pepuscan.com/api/eth-rpc',
  // dwellir throttles queryStorageAt bursts across both bifrost endpoints (same key) which stalled bifrost-dex; polkadot side moved to liebi
  // bifrost adapters read storage over HTTP JSON-RPC via helper/chain/substrate.js (the wss entries are kept for anything still on @polkadot/api)
  BIFROST_P_RPC: "wss://eu.bifrost-polkadot-rpc.liebi.com/ws",
  BIFROST_K_RPC: "wss://api-bifrost-kusama.n.dwellir.com/" + _yek,
  BIFROST_POLKADOT_RPC: "https://eu.bifrost-polkadot-rpc.liebi.com",
  BIFROST_KUSAMA_RPC: "https://api-bifrost-kusama.n.dwellir.com/" + _yek,
  // substrate chains read over HTTP JSON-RPC (helper/chain/substrate.js), comma separated fallbacks
  BITTENSOR_RPC: 'https://entrypoint-finney.opentensor.ai',
  POLYMESH_RPC: 'https://mainnet-rpc.polymesh.network',
  ASTAR_SUBSTRATE_RPC: 'https://astar.api.onfinality.io/public,https://rpc.astar.network,https://astar-rpc.dwellir.com',
  SORA_RPC: 'https://mof2.sora.org',
  POLKADOT_RELAY_RPC: 'https://rpc.polkadot.io,https://polkadot-rpc.publicnode.com,https://dot-rpc.stakeworld.io',
  POLKADOT_ASSETHUB_RPC: 'https://polkadot-asset-hub-rpc.polkadot.io,https://statemint.api.onfinality.io/public',
  HYDRATION_SUBSTRATE_RPC: 'https://hydration-rpc.n.dwellir.com,https://rpc.sin.hydration.cloud', // rpc.hydradx.cloud answers 521
  BLOCKFROST_PROJECT_ID: 'mai'+'nnetkI9zWvNxCmBGj2o3'+'afH8b0MYqkmX4xJS',
  FUEL_CUSTOM_RPC: 'https://mainnet.fuel.network/v1/graphql',
  TATUM_PUBLIC_API_KEY: "t-" + "698992414f6f4e3435d62161" + "-3d94ca2d70024efdaf3ca6fd",
  KEETA_RPC: "https://rep1.main.network.api.keeta.com/api",
  // Alkanes (metaprotocol on Bitcoin): metashrew/alkanes-rs JSON-RPC serving alkanes_simulate; comma separated fallbacks
  ALKANES_RPC: "https://mainnet.subfrost.io/v4/subfrost",
  CRYPTOAPIS_API_KEY: "35c1b8a" + "cd1119" + "b98dbe59e821ab734b87dfe6f84",
  PROPTECH_RPC: "https://mainnet.ptekcoin.com",
  FLARE_ARCHIVAL_RPC: 'https://flare-explorer.flare.network/api/eth-rpc',
  PROM_RPC: 'https://promscan.io/api/eth-rpc,https://prom-rpc.eu-north-2.gateway.fm',
  RISE_ARCHIVAL_RPC: 'https://explorer.risechain.com/api/eth-rpc', // public rpc.risechain.com caps eth_getLogs at 5000 blocks
  // PAST block is served only by drpc: blockdaemon answers "state at block N is pruned" and
  // rpc.mainnet.arc.io 429s every archival read, even a single batch of 50 after sitting idle.
  // drpc therefore leads, and is also the fastest of the three at the latest block.
  ARC_RPC: 'https://rpc.drpc.mainnet.arc.io,https://rpc.mainnet.arc.io,https://rpc.blockdaemon.mainnet.arc.io',
  ARC_RPC_CHAIN_ID: '5042',
  // explorer.arc.io/api/eth-rpc answers every programmatic request with HTTP 403.
  ARC_ARCHIVAL_RPC: 'https://rpc.arc-scan.org,https://rpc.blockdaemon.mainnet.arc.io,https://rpc.nodeflare.app/arc/public', // public archive fallbacks; use <=100k-block log ranges
  // Arc is not in the SDK Multicall3 deployment map; canonical Multicall3 is deployed there.
  // 300 calls per batch return the same results as 50 on drpc, rpc.mainnet.arc.io and blockdaemon (3000 x positions()),
  // with 6x fewer requests: lift-v1, argus-world and the uniswap v3/v4 listings each sent 1000+ per run at 50.
  ARC_MULTICALL_CHUNK_SIZE: '300',
  // Bitcoin Swap (482120): canonical Multicall3 is not deployed; this is the verified Multicall3 deployment on the chain.
  BTCWCHAIN_RPC: 'https://rpc.btcw.tech',
  BTCWCHAIN_RPC_CHAIN_ID: '482120',
  BTCWCHAIN_RPC_MULTICALL: '0xA0093EA76633A983364cb2582959870eaffDdea0',
  ZILLIQA_RPC_MULTICALL: '0xcA11bde05977b3631167028862bE2a173976CA11',
  RLS_ARCHIVAL_RPC: 'https://mainnet-archive.rayls.com',
  CRONOS_RPC: 'https://evm.cronos.org,https://rpc.vvs.finance,https://cronos.drpc.org,https://cronos.rpc.sentio.xyz,https://evm-cronos.crypto.org',
  // the SDK defaults cronos to 50 calls per batch; 300 works now (1500 x allPairs + getReserves, same results) and
  // cuts requests 6x for the uni-v2 forks there (VVS, MM Finance: 1300-2800 requests per run). A batch that is
  // too heavy is split by the SDK and retried, so this is never worse than 50.
  CRONOS_MULTICALL_CHUNK_SIZE: '300',
  // chains with no provider in the SDK providers list (chainid.network RPCs)
  AREA_RPC: 'https://mainnet-rpc.areum.network,https://mainnet-rpc2.areum.network', // Areum Network, chainId 463
  BCYPHER_RPC: 'https://mainapi.bchscan.io', // BC Hyper Chain, chainId 3030
  MAYA_L2_RPC: 'https://rpc.mayachain.io', // MAYA CHAIN (Arbitrum Orbit L2), chainId 6292
  MAYA_L2_RPC_CHAIN_ID: '6292',
  // p2p/everstake neon proxies are gone (dns), thirdweb refuses the chain; blockscout's eth-rpc proxy still serves it
  NEON_EVM_RPC: 'https://neon.blockscout.com/api/eth-rpc',
  ETN_RPC: 'https://blockexplorer.electroneum.com/api/eth-rpc',
  THORCHAIN_LCD: 'https://gateway.liquify.com/chain/thorchain_api',
  INITIA_LCD: 'https://rest.initia.xyz',
  LUXA_LCD: 'https://api.luxaecosystem.xyz,https://luxaecosystem.alwaysdata.net',
  // rest.cosmos.directory/persistence (the SDK default) proxies rest.core.persistence.one, which answers 403 with an HTML page to the production runner
  PERSISTENCE_LCD: 'https://persistence-api.polkachu.com,https://rest.cosmos.directory/persistence',
  // mainnet.telos.net/evm now serves a 404 or an HTML page with HTTP 200, which the sdk treats as a successful call with a null result; rpc1.eu.telos.net hangs
  TELOS_RPC: 'https://rpc.telos.net,https://rpc1.us.telos.net/evm,https://telos.drpc.org,https://public.1rpc.io/telos/evm',
  TELOS_RPC_MULTICALL_V3: '0x4E06d6ec4a3A90790edee253C8BF098bbb4F51E5',
  // Somnia Tokyo, chainId 50321 - separate mainnet chain from Somnia (5031), not in the SDK providers list
  SOMNIA_TOKYO_RPC: 'https://api.tokyo.infra.mainnet.somnia.network',
  SOMNIA_TOKYO_RPC_MULTICALL_V3: '0xcA11bde05977b3631167028862bE2a173976CA11',
  // Viction: canonical Multicall3 is deployed (since block 87169904) but missing from the SDK deployment map, so every call went out as a single eth_call.
  // The SDK map entry is added too; drop this line once that sdk version is in use, the map also knows the deployment block.
  TOMOCHAIN_RPC_MULTICALL_V3: '0xcA11bde05977b3631167028862bE2a173976CA11',
  MERLIN_RPC_MULTICALL_V3: '0x46063722c010AF39E465d286B84936A12aFb81F0',
  // evm.mantrachain.io pruned its block results ("height N is not available, lowest height is 19.7M"), so logs before that only come from the archive node
  MANTRA_ARCHIVAL_RPC: 'https://evm.archive.mantrachain.io,https://blockscout.mantrascan.io/api/eth-rpc',
  // Dexalot L1 has no Multicall3, so every multiCall goes out as single calls, and its two public rpcs answer 429 to a burst of them
  DEXALOT_RPC_MAX_PARALLEL: '2',
  // Elysium (chainId 99901): the SDK only knows rpc.elysium.kinetiq.xyz, which answers 429 to a single adapter run
  ELYSIUM_RPC: 'https://elysium.drpc.org,https://rpc.elysium.kinetiq.xyz',
  // BSV: the SDK only knows whatsonchain, which answers 429 with an HTML page to the production runner; bitails serves the same `/address/<a>/balance` shape
  BSV_EXPLORER_API: 'https://api.whatsonchain.com/v1/bsv/main,https://api.bitails.io',
  KUSAMA_ASSETHUB_SUBSTRATE_RPC: 'https://kusama-asset-hub-rpc.polkadot.io,https://statemine.api.onfinality.io/public',
  QOM_CHAIN_RPC: 'https://rpc.qomx.io',
  QOM_CHAIN_RPC_CHAIN_ID: '33303',
  RECEH_RPC_MULTICALL_V3: '0xA131F04149CFA29b3f05d361EA807e737C9b1D95',
}

const ENV_KEYS = [
  ...BOOL_KEYS,
  ...Object.keys(DEFAULTS),
  'ELASTICSEARCH_CONFIG',
  'GETBLOCK_KEY',
  'LOFTY_API',
  'SOLANA_RPC_CLIENT',
  'OLYMPUS_GRAPH_API_KEY',
  'SUMMER_HISTORY_ENDPOINT',
  'SUMMER_AJNA_ENDPOINT',
  'SUMMER_CONFIRMED_VAULTS_ENDPOINT',
  'ETHEREUM_TOKENS_ENDPOINT',
  'FBTC_ACCESS_TOKEN',
  'UNISAT_AUTH',
  'RPC_PROXY_URL',
  'BLACKSAIL_API_KEY',
  'BITCOIN_CACHE_API',
  'DEBANK_API_KEY',
  'SMARDEX_SUBGRAPH_API_KEY',
  'ALLIUM_API_KEY',
  'DUNE_API_KEYS',
  'NEAR_RPC',
  'TON_API_KEY',
  'FLOW_NON_EVM_RPC',
  'PROXY_AUTH',
  'UI_TOOL_MODE',
  'P0_API_KEY',
  'CRYPTOAPIS_API_KEY',
  'TATUM_PUBLIC_API_KEY',
  'TATUM_API_KEY',
  'TEAM_WEBHOOK',
  'HIRO_API_KEY',
  'APTOS_API_KEY',
  'CANTON_API', // <base url>?key=<api key>
  'LLAMA_VERIFIED_API',
]

Object.keys(DEFAULTS).forEach(i => {
  if (!process.env[i]) process.env[i] = DEFAULTS[i] // this is done to set the chain RPC details in @defillama/sdk
})


function getEnv(key) {
  if (!ENV_KEYS.includes(key)) throw new Error(`Unknown env key: ${key}`)
  const value = process.env[key] ?? DEFAULTS[key]
  return BOOL_KEYS.includes(key) ? !!value : value
}

module.exports = {
  ENV_KEYS,
  getEnv,
}
