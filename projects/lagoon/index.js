const sdk = require("@defillama/sdk");
const { getLogs } = require("../helper/cache/getLogs");
const { getUniqueAddresses } = require("../helper/utils");

const config = {
  arbitrum: {
    vaults: [
      "0x99CD0b8b32B15922f0754Fddc21323b5278c5261", // Yield Algo Trading
    ],
    optinProxyFactory: {
      address: "0x9De724B0efEe0FbA07FE21a16B9Bf9bBb5204Fb4",
      fromBlock: 358686643
    },
    beaconFactory: {
      address: "0x58a7729125acA9e5E9C687018E66bfDd5b2D4490",
      fromBlock: 324144504
    },
  },
  arc: {
    optinProxyFactory: {
      address: "0xf185b0083fd2446d3742FE3f4C3175B7e306752b",
      fromBlock: 20837440
    },
  },
  avax: {
    optinProxyFactory: {
      address: "0xC094C224ce0406BC338E00837B96aD2e265F7287",
      fromBlock: 65620725
    },
    beaconFactory: {
      address: "0x5E231C6D030a5c0f51Fa7D0F891d3f50A928C685",
      fromBlock: 62519141
    },
  },
  base: {
    vaults: [
      "0xFCE2064B4221C54651B21c868064a23695E78f09", // 722Capital-ETH
      "0x8092cA384D44260ea4feaf7457B629B8DC6f88F0", // DeTrade Core USDC
      "0xB09F761Cb13baCa8eC087Ac476647361b6314F98", // 722Capital-USDC
    ],
    optinProxyFactory: {
      address: "0x6FC0F2320483fa03FBFdF626DDbAE2CC4B112b51",
      fromBlock: 32988756
    },
    beaconFactory: {
      address: "0xC953Fd298FdfA8Ed0D38ee73772D3e21Bf19c61b",
      fromBlock: 29100401
    },
  },
  bsc: {
    optinProxyFactory: {
      address: "0x3f680ab9e51eeed9381de5275f4995611ff884d5",
      fromBlock: 106552832 // day before the first vault deployment, factory logs are empty before
    },
    // use this vault list if failed to get vault list from factory logs
    fallbackVaults: [
      "0x236582bb8e6b5d382e346d2ee80e1a7273d4cd4a", // SPY ETF
    ],
  },
  berachain: {
    vaults: [],
    optinProxyFactory: {
      address: "0x245d1C095a0fFa6f1Af0f7Df81818DeFc9Cfc69D",
      fromBlock: 7858746
    },
    beaconFactory: {
      address: "0x7CF8cF276450BD568187fDC0b0959D30eC599853",
      fromBlock: 4061769
    },
  },
  ethereum: {
    vaults:
      [
        "0x07ed467acD4ffd13023046968b0859781cb90D9B", // 9Summits Flagship ETH
        "0x03D1eC0D01b659b89a87eAbb56e4AF5Cb6e14BFc", // 9Summits Flagship USDC
        "0xB09F761Cb13baCa8eC087Ac476647361b6314F98", // 9Summits & Tulipa Capital cbBTC 
        "0x8092cA384D44260ea4feaf7457B629B8DC6f88F0", // Usual Invested USD0++ in stUSR
        "0x66dCB62da5430D800a1c807822C25be17138fDA8", // Unity Trust
        "0x71652D4898DE9A7DD35e472a5fe4577eC69d82f2", // Trinity Trust
        "0x7895a046b26cc07272b022a0c9bafc046e6f6396", // Noon tacUSN
        "0x8245FD9Ae99A482dFe76576dd4298f799c041D61", // Usual Invested USD0++ in USCC & USTB
        "0xaf87b90e8a3035905697e07bb813d2d59d2b0951", // Usual Invested USD0++ in TAC
      ],
    optinProxyFactory: {
      address: "0x8D6f5479B14348186faE9BC7E636e947c260f9B1",
      fromBlock: 22940919
    },
    beaconFactory: {
      address: "0x09C8803f7Dc251f9FaAE5f56E3B91f8A6d0b70ee",
      fromBlock: 22218451
    },
  },
  flare: {
    optinProxyFactory: {
      address: "0x70274c69ef1fa492506394d982391c6f3008e785",
      fromBlock: 67163254
    },
  },
  hemi: {
    optinProxyFactory: {
      address: "0xb457e9c025a8af99e32b03668e34f80d20a71d2c",
      fromBlock: 4091219
    },
  },
  hyperliquid: {
    optinProxyFactory: {
      address: "0x90beB507A1BA7D64633540cbce615B574224CD84",
      fromBlock: 12973305,
    },
  },
  katana: {
    vaults: [],
    optinProxyFactory: {
      address: "0xC094C224ce0406BC338E00837B96aD2e265F7287",
      fromBlock: 6025911
    },
    beaconFactory: {
      address: "0x37F4B3f0102FDC1ff0C7eF644751052fb276dc6e",
      fromBlock: 4544281
    },
  },
  linea: {
    optinProxyFactory: {
      address: "0x8D6f5479B14348186faE9BC7E636e947c260f9B1",
      fromBlock: 23119208
    },
  },
  mantle: {
    optinProxyFactory: {
      address: "0xc094c224ce0406bc338e00837b96ad2e265f7287",
      fromBlock: 82320704
    },
    beaconFactory: {
      address: "0x57D969B556C6AebB3Ac8f54c98CF3a3f921d5659",
      fromBlock: 79901742,
    },
  },
  optimism: {
    optinProxyFactory: {
      address: "0xA8E0684887b9475f8942DF6a89bEBa5B25219632",
      fromBlock: 141662524
    },
  },
  plasma: {
    optinProxyFactory: {
      address: "0xF838E8Bd649fc6fBC48D44E9D87273c0519C45c9",
      fromBlock: 2236159
    },
  },
  polygon: {
    optinProxyFactory: {
      address: "0x0C0E287f6e4de685f4b44A5282A3ad4A29D05a91",
      fromBlock: 76939871
    },
  },
  rls: {
    optinProxyFactory: {
      address: "0xfa032de1214fd89b465c306bf46f778318bde357",
      // factory deployed at block 961852. Lowered from 960000 so the log cache resets and rescans:
      // the public RPC returned no historical logs, so only 2 of the factory's vaults had been cached
      fromBlock: 950000
    },
  },
  robinhood: {
    optinProxyFactory: {
      address: "0x1e17e7848b2f56f75b16550471f455071a9f955f",
      fromBlock: 54200817
    },
  },
  sonic: {
    optinProxyFactory: {
      address: "0x6FC0F2320483fa03FBFdF626DDbAE2CC4B112b51",
      fromBlock: 38968917
    },
    beaconFactory: {
      address: "0x99CD0b8b32B15922f0754Fddc21323b5278c5261",
      fromBlock: 21645993,
    }
  },

  tac: {
    optinProxyFactory: {
      address: "0x66Ab87A9282dF99E38C148114F815a9C073ECA8D",
      fromBlock: 2334460
    },
    beaconFactory: {
      address: "0x3e39E287B4c94aC18831A63E5a6183Aa42cd85c3",
      fromBlock: 1817048,
    },
    // use this vualt list if failed to get vault list from factory logs
    fallbackVaults: [
      '0x279385c180f5d01c4a4bdff040f17b8957304762', // Noon USN
      '0xc218333954e5f6add5f9460396c2181039cce67b', // Usual Invested USD0++
      '0x85af3c2755f17ba26d7326e8069bf10719441068', // pufETH TAC
    ]
  },
  monad: {
    optinProxyFactory: {
      address: "0xcCdC4d06cA12A29C47D5d105fED59a6D07E9cf70",
      fromBlock: 36249718
    },
  },

  unichain: {
    vaults: [],
    optinProxyFactory: {
      address: "0x6FC0F2320483fa03FBFdF626DDbAE2CC4B112b51",
      fromBlock: 22021431
    },
    beaconFactory: {
      address: "0xaba1A2e157Dae248f8630cA550bd826725Ff745c",
      fromBlock: 14576623
    },
  },
  wc: {
    optinProxyFactory: {
      address: "0xC094C224ce0406BC338E00837B96aD2e265F7287",
      fromBlock: 16717424
    },
    beaconFactory: {
      address: "0x600fA26581771F56221FC9847A834B3E5fd34AF7",
      fromBlock: 14294168
    },
  },
};

const vaultsBlacklist = new Set([
  "0xDe7CFf032D453Ce6B0a796043E75d380Df258812", // vault tac 9S, used mostly by another vault: 9s flagship, on Eth mainnet
  "0xd6DaBAf70977a867Fa884844FC5DCb21DE81c498", // vault tac 9s. but on TAC chain
  "0xd730f24d993398d29dbaa537b6e1bd71a55df775", // test vault with fake totalAssets 
  "0xd730f24d993398d29dbaa537b6e1bd71a55df775", // test vault with fake totalAssets
  "0xb114b5a99652a6f6e1e9c13da0a544dc634007b5", // hyperliquid (hyperevm)
  "0x17488aed11845d92f1f113e8df51f497465d715c", // base test vault with fake totalAssets
  "0xbE7Db44F4Ce20Dac83b578B94FD35087F66E9754", // base TruMarket: NAV from the curator Safe re-depositing its own USDC, ~125 USDC held
].map(i => i.toLowerCase()))

function keepVault(vault, vaultBlacklist) {
  return !vaultBlacklist.has(vault.toLowerCase())
}

const nullAddress = "0x0000000000000000000000000000000000000000";
const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const INDEXER_PAIR_THRESHOLD = 500;
const INDEXER_CHAINS = new Set([
  "ethereum", "base", "arbitrum", "avax", "optimism", "polygon",
  "bsc", "berachain", "hyperliquid", "monad", "unichain", "robinhood",
]);
const HEX_ADDR_RE = /^0x[0-9a-f]{40}$/;

async function getNestedPairsFromIndexer(api, activeVaults, activeSafes) {
  await api.getBlock();
  const vaults = activeVaults.filter((a) => HEX_ADDR_RE.test(a));
  const safes = activeSafes.filter((a) => HEX_ADDR_RE.test(a));
  if (!vaults.length || !safes.length) return [];
  const shortVaults = [...new Set(vaults.map((v) => v.slice(0, 10)))];
  const paddedSafes = safes.map((s) => `0x000000000000000000000000${s.slice(2)}`);
  const sql = `
    SELECT
      address AS vault,
      lower(concat('0x', right(topic2, 40))) AS safe
    FROM evm_indexer.logs
    PREWHERE chain = {chain:UInt64}
      AND short_address IN (${shortVaults.map((s) => `'${s}'`).join(",")})
      AND short_topic0 = '${TRANSFER_TOPIC.slice(0, 10)}'
      AND block_number <= {toBlock:UInt32}
    WHERE address IN (${vaults.map((v) => `'${v}'`).join(",")})
      AND topic0 = '${TRANSFER_TOPIC}'
      AND topic2 IN (${paddedSafes.map((s) => `'${s}'`).join(",")})
    GROUP BY vault, safe`;
  return sdk.queryIndexerSql(sql, { chain: api.chainId, toBlock: api.block });
}

// Lagoon Safes can hold shares of other counted Lagoon vaults; take the value of those shares out of the issuer once.
async function vaultsTvl(api, vaults) {
  if (!vaults.length) return;
  const assets = await api.multiCall({ abi: "address:asset", calls: vaults });
  const totalAssets = await api.multiCall({ abi: "uint256:totalAssets", calls: vaults });
  const supplies = await api.multiCall({ abi: "erc20:totalSupply", calls: vaults });
  const safes = await api.multiCall({ abi: "address:safe", calls: vaults, permitFailure: true });
  api.addTokens(assets, totalAssets);

  const owners = {};
  const activeVaults = [];
  const vaultIndex = {};
  vaults.forEach((vault, i) => {
    const v = vault.toLowerCase();
    vaultIndex[v] = i;
    const ta = BigInt(totalAssets[i]);
    if (ta > 0n && BigInt(supplies[i]) > 0n) activeVaults.push(v);
    const safe = safes[i]?.toLowerCase();
    if (!safe || safe === nullAddress || ta === 0n) return;
    (owners[safe] ??= new Set()).add(v);
  });

  const activeSafes = Object.keys(owners);
  if (!activeVaults.length || !activeSafes.length) return;

  let pairs = [];
  const fullPairCount = activeVaults.length * activeSafes.length;
  if (fullPairCount > INDEXER_PAIR_THRESHOLD && INDEXER_CHAINS.has(api.chain) && sdk.isIndexerSqlEnabled()) {
    const rows = await getNestedPairsFromIndexer(api, activeVaults, activeSafes);
    rows.forEach(({ vault, safe }) => {
      const v = vault.toLowerCase();
      const s = safe.toLowerCase();
      const set = owners[s];
      const i = vaultIndex[v];
      if (i === undefined || !set) return;
      // a Safe used only by this vault holds its own shares, which no other counted vault includes
      if (!(set.size === 1 && set.has(v))) pairs.push({ i, safe: s });
    });
  } else {
    if (fullPairCount > INDEXER_PAIR_THRESHOLD && INDEXER_CHAINS.has(api.chain)) {
      sdk.log(`lagoon ${api.chain}: indexer sql is not configured, falling back to full balanceOf matrix (${fullPairCount} calls)`);
    }
    activeVaults.forEach((v) => {
      const i = vaultIndex[v];
      // a Safe used only by this vault holds its own shares, which no other counted vault includes
      Object.entries(owners).forEach(([safe, set]) => { if (!(set.size === 1 && set.has(v))) pairs.push({ i, safe }); });
    });
  }

  if (!pairs.length) return;
  const shares = await api.multiCall({ abi: "erc20:balanceOf", calls: pairs.map(({ i, safe }) => ({ target: vaults[i], params: [safe] })) });
  const held = pairs.map(({ i }, j) => ({ i, shares: shares[j] })).filter(({ shares }) => BigInt(shares) > 0n);
  if (!held.length) return;
  // size the overlap with the vault's own share accounting (convertToAssets includes Lagoon's virtual offset)
  const nested = await api.multiCall({ abi: "function convertToAssets(uint256) view returns (uint256)", calls: held.map(({ i, shares }) => ({ target: vaults[i], params: [shares] })), permitFailure: true });
  held.forEach(({ i }, k) => { if (nested[k]) api.add(assets[i], -BigInt(nested[k])); });
}

Object.keys(config).forEach((chain) => {
  let { vaults, beaconFactory, optinProxyFactory } = config[chain];

  module.exports[chain] = {
    tvl: async (api) => {
      if (config[chain].fallbackVaults) {
        try {
          const beaconFactoryVaults = await getBeaconFactoryVaults({ api, factory: beaconFactory?.address, fromBlock: beaconFactory?.fromBlock });
          const optinProxyFactoryVaults = await getOptinProxyFactoryVaults({ api, factory: optinProxyFactory?.address, fromBlock: optinProxyFactory?.fromBlock });
          vaults = [...beaconFactoryVaults, ...optinProxyFactoryVaults]
        } catch (e) {
          vaults = config[chain].fallbackVaults;
        }
      } else {
        if (!vaults) vaults = [];
        let beaconFactoryVaults = await getBeaconFactoryVaults({ api, factory: beaconFactory?.address, fromBlock: beaconFactory?.fromBlock });
        let optinProxyFactoryVaults = await getOptinProxyFactoryVaults({ api, factory: optinProxyFactory?.address, fromBlock: optinProxyFactory?.fromBlock });
        beaconFactoryVaults = beaconFactoryVaults.filter((v) => keepVault(v, vaultsBlacklist));
        optinProxyFactoryVaults = optinProxyFactoryVaults.filter((v) => keepVault(v, vaultsBlacklist));
        vaults = [...vaults, ...beaconFactoryVaults, ...optinProxyFactoryVaults]
      }

      vaults = getUniqueAddresses(vaults)
      await vaultsTvl(api, vaults)
      return api.getBalances()
    }
  }
}
)

module.exports.methodology = "Sums totalAssets of Lagoon vaults, minus shares of counted vaults held by other counted vaults' Safes.";



const BeaconProxyDeployed = "0xfa8e336138457120a1572efbe25f72698abd5cca1c9be0bce42ad406ff350a2b";
async function getBeaconFactoryVaults({ api, factory, fromBlock }) {
  if (!api || !factory || !fromBlock) return [];
  const logs = await getLogs({
    api,
    target: factory,
    topic: BeaconProxyDeployed,
    eventAbi: "event BeaconProxyDeployed(address proxy, address deployer)",
    onlyArgs: true,
    fromBlock: fromBlock,


  });
  if (!logs) return [];
  return logs.map((vault) => vault.proxy);
}
const ProxyDeployed = "0x8b5fd0eb1f997b4ecac1f234109294d6ace2519fc7abeab9f315fef38e2eb1dc";
async function getOptinProxyFactoryVaults({ api, factory, fromBlock }) {
  if (!api || !factory || !fromBlock) return [];
  const logs = await getLogs({
    api,
    target: factory,
    topic: ProxyDeployed,
    eventAbi: "event ProxyDeployed(address proxy, address deployer)",
    onlyArgs: true,
    fromBlock: fromBlock,
  });
  if (!logs) return [];
  return logs.map((vault) => vault.proxy);
}
