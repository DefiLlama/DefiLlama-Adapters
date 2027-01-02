module.exports = {
  hourlyRun: [
    [
      {
        // 'fxdao': '/fxdao/api.js',
        'harvest': '/harvest.js',
        // 'astar-dapps-staking': '/astar-dapps-staking/api',  // moved to main runner (HTTP substrate reads)
        'injective-orderbook': '/injective-orderbook/api',
        // 'lisa': '/lisa/api',
        // 'zest': '/zest/api',
        // 'hermetica-hbtc': '/hermetica-hbtc/api',
      },
      {
        // 'hermetica': '/hermetica/api',
        // moved to main runner (HTTP substrate reads)
        // 'bifrost-staking': '/bifrost-staking/api',
        // 'sora': '/sora/api',
        // 'bifrost-dex': '/bifrost-dex/api',
        // 'bifrost-liquid-crowdloan': '/bifrost-liquid-crowdloan/api',
        // 'hatom-tao-bridge': '/hatom-tao-bridge/api',
      },
      // {
        // 'blend-pools': '/blend-pools/api.js',  // moved to rpc proxy
        // 'blend-pools-v2': '/blend-pools-v2/api.js',  // moved to rpc proxy
        // 'blend-backstop': '/blend-backstop/api.js',  // moved to rpc proxy
        // 'blend-backstop-v2': '/blend-backstop-v2/api.js',  // moved to rpc proxy
        // 'genshiro': '/genshiro/api',
        // 'streamflow': '/streamflow/index',
        // 'hydradex-v3': '/hydradex-v3/index.js',  // project is dead, there is a new chain hydragon
        // 'parallel-staking': '/parallel-staking/api',
        // 'parallel-crowdloan': '/parallel-crowdloan/api',
        // 'parallelamm': '/parallelamm/api',
        // 'parallel-lending': '/parallel-lending/api',
        // 'parallel-stream': '/parallel-stream/api',
        // 'polkadex': '/polkadex/api', // dead/paused ??
      // },
      // {  // interlay chain is shutdown
      //   'interlay-btc': '/interlay-btc/api',
      //   'interlay-staking': '/interlay-staking/api',
      //   'interlay-collateral': '/interlay-collateral/api',
      //   'interlay-dex': '/interlay-dex/api',
      //   'interlay-lending': '/interlay-lending/api',
      // },
      {
        // 'hydradx': '/hydradx/api.js',  // moved to main runner (HTTP substrate reads)
        // 'zest-v2': '/zest-v2/api.js',
      },
      // { // dead
      //   'manta-atlantic-stake': '/manta-atlantic-stake/api',
      //   'mantadex': '/mantadex/api',
      // },
      {
        // moved to main runner (HTTP substrate reads)
        // 'acala-staking': '/acala-staking/api',
        // 'acala-lcdot': '/acala-lcdot/api',
        // 'tapio': '/tapio/api',
        // 'acala-lending': '/acala-lending/api',
        // 'acala-dex': '/acala-dex/api',
      },
      {
        // moved to main runner (HTTP substrate reads)
        // 'karura-lending': '/karura-lending/api',
        // 'karura-staking': '/karura-staking/api',
        // 'taiga': '/taiga/api',
        // 'karura-dex': '/karura-dex/api',
      },
      {
        // 'kintsugi': '/kintsugi/api',   // kintsugi chain is shutdown
        // 'jewelswap-lev-farming': '/jewelswap-lev-farming/index',
        // 'jewelswap-nft': '/jewelswap-nft/index',

      },
      {
        // 'newbitcoin': '/newbitcoin/index', // is dead
        'nemoswap': '/nemoswap/index',
        // 'stackingdao': '/stackingdao/api',
        // 'stacks': '/stacks/api',
      },
    ],
  ],
  bulky: [
    [{
      // 'quantumx-network': '/quantumx-network/index',
      // 'polkadot': '/treasury/polkadot-api',  // moved to main runner (HTTP substrate reads)
      'pcs-v2': '/pancake-swap/pcs-v2-onchain',
      // 'stackswap': '/stackswap/api',
      // 'velar-amm': '/velar-amm/api',
      // 'alexlab': '/alexlab/api',
      // 'satoshi-dex': '/satoshi-dex/api',
      'raydium': '/raydium/index',
      // 'vitcswap': '/vitcswap/api',
      'defichain-loans': '/defichain-loans',
      // 'kamino': '/kamino/api',
      // '1inch': '/1inch/apiCache',
      // 'izumi': '/izumi/api', // projects/izumi/api no longer exists, the entry only logged a load error on every run
      // 'summer-fi': '/summer-fi/index',
      'sunswap-v2': '/sunswap-v2/api',
      // unicrypt: '/unicrypt/apiCache',
      // deeplock: '/deeplock/apiCache',
      // pinksale: '/pinksale/index',
      // 'team-finance': '/team-finance/api',
      // synthetix: '/synthetix/apiCache',
      // dxsale: '/dxsale/apiCache',
      blum: '/blum/api',
      // 'yodeswap': '/yodeswap/api',  // dogechain is dead
      // 'dogeswap-org': '/dogeswap-org/api',  // dogechain is dead
      'o2': '/o2/api',
      'xrpl-dex': '/xrpl-dex/api',
      'xrpl-lending': '/xrpl-lending/api',

      // breaks often
      // 'equilibrium': '/equilibrium/api',
      // 'hydradex': '/hydradex.js',
    }],
  ],
}
