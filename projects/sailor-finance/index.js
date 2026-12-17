const { getLogs } = require('../helper/cache/getLogs')
const { getCache, setCache } = require('../helper/cache')
const { sumTokens2 } = require('../helper/unwrapLPs')

const factory = '0xa51136931fdd3875902618bf6b3abe38ab2d703b'
const poolCreated = 'event PoolCreated(address indexed token0, address indexed token1, uint24 indexed fee, int24 tickSpacing, address pool)'

// Public Sei RPCs no longer serve PoolCreated logs from the factory deployment block,
// and the old pool-list API returns 404. These pools were verified against factory()
// and include the latest pool created on 2026-02-13. Newer pools are added from
// recent factory logs while those logs are still retained, then kept in cache.
const seedPools = [
  '0x001f9a0f9efbf8ece651e2c9de0f31d2a82c0022',
  '0x01605267826e5fd464c461a1acb2c726ef9fef5d',
  '0x01ee4b306b41d0683455f1d0399f4e0b280108eb',
  '0x029a51f4a27cfe4843e94d0f959877694676efdb',
  '0x038aac60e1d17ce2229812eca8ee7800214baffc',
  '0x05704519ceb381e7ddda5cd151e0c98033296244',
  '0x06899525741af98897f03ad31030b426ffe7c151',
  '0x0699506b264e82511b83595338b4d4a9b43c20fc',
  '0x0d3d3e110d64d11e6eb3a899e19e4283b8e68ea8',
  '0x0d7a70fe5e4cf1ee7f72956c3340babe8cd2c42c',
  '0x0e45af70aaaef28058233924614dec27d49bf17c',
  '0x0ef33501ce22667775a33273c82f902ae6b69e9b',
  '0x0fe18fbb231f82e574a76b380eee5a6cc5673054',
  '0x0fee24d916da216c622310e9044110b9c15076ea',
  '0x1082a17c995ff74bd480bf62db5639840aa1a32e',
  '0x12fe9a4d0bda2e2b65dfc43153f798e39140746a',
  '0x13a7c6c79af4446b5a6e033b408be64562ad56aa',
  '0x13bc17aa02c49aa6ccd20c54d7999e495782c52b',
  '0x1414e53bb41ad71aa866ea23d57f805e33316d38',
  '0x17788b3c92441595398355ee25d56482fefeb3a9',
  '0x1969e6777cb3cc5d115edf1350b99ebb527ccacd',
  '0x19e904989e7ec7c4cd33ab591d14b6b8b9e5db0a',
  '0x1b05d4f46ccb990fa869d06e1ec45fba079e9049',
  '0x1b1787a309cfc473a7e7f791e7c6f7736929f098',
  '0x1c6aa200bb3804f84fe60854841f51e62c989680',
  '0x1d05a2c7a90c64c894c91d2c5e76cea8d686e44f',
  '0x207cf94ae0b98de0cab39d83721c0b30f7628118',
  '0x22d1bde494f4626dbb723997b0e70aa96e5d57d5',
  '0x23ce45a8858e248d80c2ea834209f1b0634ced06',
  '0x23f0abfdb24468001af1ca63d16806c0afaf98b8',
  '0x2449b738608df4805911033e6c1269a4b8d24d52',
  '0x24fb65ea2d6dc1040ffdca78a87e2a555a47a534',
  '0x25178e744d1e7eaddad134866a84884a7e5ee56b',
  '0x255c10d7a6590cc151f19559d666cafe91a40aa9',
  '0x27662242d7a09bff59543648c765d8dd9cea5324',
  '0x27f13ed96388bcf893eb14d49ef51b4db4f21d70',
  '0x28634b5703542037565b99ee8b6f0efbd864588d',
  '0x29736169030de5e176dd2c90d7b672460da64cb6',
  '0x2ab36debcc4667484b107fabaf54910c27c4dccc',
  '0x2b70a85ffa1e7a0ba0bb84a98e572c01e437103b',
  '0x2c699ce47fc80f1efc53de9778c5bf10103691b2',
  '0x2e691f6d0d5d8570c147b81f9f362e7afc209470',
  '0x2ebcdfaad85dce373324effb2579fb71ba1bde03',
  '0x2f3c978dbf5e012bcc606832769e1ab4dc4e2407',
  '0x38eac9dfec2c2b0e494b4f89eb70c8c2d56dc397',
  '0x39bece3f5241b9220f7a9fc2361c88afe512e7da',
  '0x3ad7e02c119c95bdb293cbe550cebaa26724df04',
  '0x3bd43c3ec63a76a052f7f206800972c6c116ba8e',
  '0x3e09ddca793005eb8c70c43a16d0504c0016576f',
  '0x3ed56d736c8f252024968cbbb501d67a62a17547',
  '0x3f89f24b8668d779d9c94121b6c18dc345d728d7',
  '0x40d9097cf866cbfff083a34ab7845e6652842fe0',
  '0x41a892a7c14bb5a57d27e3eb6bdd3b849ffeae34',
  '0x427fe127c411151c75b2ca5e74d818003b03cf35',
  '0x449471e438d40c87451ccfacbe7c78cc0a9b59b7',
  '0x44b13cd80a9a165a4cea7b6a42952a9a14bd8ff5',
  '0x457e337278891926c3a3bfb275a4dcec0b993afe',
  '0x476938260c7449d242df52d8ce54f570d8c57479',
  '0x4a414342614c334d20ee8ea31c1f8285025e6ba6',
  '0x4b7bf196f0a9facee995d8dbf2e4ba3687fb76ec',
  '0x4df7625e2fe2b975f4bd3b494f656f0bf286d176',
  '0x513d969587176899cc4cb9737fd8cd234257e7f4',
  '0x517bf100dc2bcf40fc6f3530596817f28b2a1778',
  '0x517f96862e58d31603cde2fd8edf597a52c8cf58',
  '0x51c8e8579a0f324d905a106aef2050bf28a5aaf1',
  '0x51d470abdb399181343b7e0693a2b5bc96f103a2',
  '0x52ff420cae694b108ced52324d865c57a945716b',
  '0x55383335b154cad6af9d14fbcd18ee475f511385',
  '0x5700a65733df8d939daf1c75c83753457dafa828',
  '0x57877956bae0e09609faf95d5bdf8c75cab75b4d',
  '0x5a9938690e2f502aaa5ca271244353af7c7265a5',
  '0x5b250d5b7d56d8db4a3b68b9e707ebee18eff32e',
  '0x5b49d6489df70aa07110d1539d76a8b8df1f44f2',
  '0x5cf37531c9416ec0fdcbc6f7768d1921841d09f8',
  '0x5e9a1fbde2cc647c47dacb30840fd60641151856',
  '0x5eaab3c6c9451b539df6c8082d58b40a2b6c23a3',
  '0x62719a803372c86d2555f6c29d55cb12f0d1c63d',
  '0x6333a56d47cdbf7dd34e9a4bfb3d030b84a463b7',
  '0x63ca292d20a1ae4e9b35a55d9250538eebb13680',
  '0x64b78f203fc4564442d589157117477ba702e698',
  '0x64c4c35ca2a4c4014b8f8b9aa993e847e6cf9736',
  '0x64c4e119c5fc058ffd86fdc8546281d1a5c3532b',
  '0x67f8d389651783d7053f8f1dc02793f7a89b543e',
  '0x694c42f2233248e29f9d612e7b01ef2c3bc0d08c',
  '0x6a1ff9d619d9880cb8876b0a10460b3bfd9dccee',
  '0x6d8cefb90d3caaaa7cc18fb4e2cf81be812287ff',
  '0x6ddf78b67b8c68637f768f7f6cef66627e12f5d3',
  '0x6ef950877331ecd713801c1488c566ce5c866819',
  '0x709e319626296fa9012eff69dce2aa49638d64d8',
  '0x70db7377f439294f3bc4fbb4d49226fdb9286409',
  '0x70e80cef2221dc4d6b13b7577fa004bff032408f',
  '0x70ffc9359bd6c8b6aa0190997eb022ce8290de24',
  '0x7158aa6de0920a91ecb64f3c42283964338ed197',
  '0x718e803eca4f14292c1aeeeb76aa76e39929f9c4',
  '0x731a30c985ddd4427deb227f272fa74749a03a5c',
  '0x74a8b509ff28c06f8c3ac4e107f528e41b43cf60',
  '0x757345fae0993be3d7077c0df92a67384b435651',
  '0x7692ed088a3dde53856c0a00366e2c0074ef597d',
  '0x7a26fdc42a2089a783f6513ea09ced4e6824c6b5',
  '0x7ae4477fedc27317de8cb30b893e5471bdcd5fa4',
  '0x7b4fade554f01ac3a77b4e00f58c874f83e38f2a',
  '0x7bfe442306e99d975fe5b0c2ff5368558b524fb4',
  '0x800f0dd197eae24fe0a3c0a8dac9b176f1c94e1a',
  '0x80fe558c54f1f43263e08f0e1fa3e02d8b897f93',
  '0x81fa1abde8ce740c829ab14e401b0d34cf8d14f7',
  '0x8442be67a7f0cf1a8c54887c5792978a9f1062fa',
  '0x86717e70ab08a598bc8e6f48ec3ae74d3b52bdbc',
  '0x877704326c9b8fe08eb5c92f6b0a75fcc3287ff6',
  '0x87db25eed1fcbe5f3e9107146da39985fc0a5571',
  '0x87f607ad3efdcbe2b3a7d1fa5ba630fa8bfe7846',
  '0x88ed740cc5b79f18648088e019065f5399ffb472',
  '0x8932afae1437c9042f99cf6024c44b44899279fd',
  '0x8a84b55862477383aaa81830c5574d05dd317be8',
  '0x8c86332415e0802288281d96da67d500da23be51',
  '0x8cc3298c979293462fde2beae4aa57be88bacb05',
  '0x8d291b88a9b7153197a4e132cbf4c5e62bc15396',
  '0x8d97b05226c1e1816699c57926cc942d64e0c7c1',
  '0x8efe2f4ada6c6161521ced6434359c629ba8d3ae',
  '0x8f0d8f151024f6cc2e44b67d0e12de2ec767099d',
  '0x90b81a3549d322b2e1f08f6fe9a16d20bcb9e161',
  '0x91750aacb3898e8ab3128dda8ba8d4657bec5f3b',
  '0x93f5ac2b1618f077fe36b88f9b6f6723e1f8ace6',
  '0x96802b97d1dc8f0c4aa280cf7dc43a721151048e',
  '0x976099802f4e4da695d0cce8c644f685e261dcaf',
  '0x977b0f0cc6fbe0bab896a51ccf7f4779f8583966',
  '0x9b62a5acb1e1d8ce64bf8a73b78221a0b8e52edc',
  '0x9c493806faeee2296170bba66724114c5be5fca6',
  '0x9c7cf66d8e4c1309dcda01a1ecf3c3c1a333b46d',
  '0x9ca64194ce1f88d11535915dc482ae0383d5f76d',
  '0x9e23fca6f64e551e61dd3cf333e3e45768d82f1d',
  '0x9eb0a1ef80c2608aadfcaa2a7cd534b51cf72c23',
  '0x9f3c88402d33e83bd99a3993c50bbf584747021c',
  '0x9ffc48d1a8e3386bb7c4f6ce3a6f8d42130dac8c',
  '0xa03165e325c1bb1692ffa4bc3fb83ad6947d5080',
  '0xa24ebc20745709b1a8190e295b28062ee0d95794',
  '0xa268b1404519f5cfd8341d7f9fe059edee6707aa',
  '0xa2a645ab20b15a6ea909403c301371e1492108f4',
  '0xa2c33a209b9ba31f33acbd384f1fe47ed9bf6306',
  '0xa3824c2d54d67b82f23205dea506a455b86d1753',
  '0xa3b553e28c3416a4ccea26d73327ca99c87d3a6c',
  '0xa4c69c4c2327b1aa33b7b45aa687e758d99309c6',
  '0xa5136d424f0156f997df9e4b14c0ee4b5ffafc94',
  '0xa53b749281444782cce9db50d1af964e8aaf4644',
  '0xa660af67afff057567ecb15a9b811c895aa50340',
  '0xa77386b7cb41a5693a0a5ad34b6bdeb9237f35ee',
  '0xa7ec01c502924e9a69ded753bc51cb5c10fbf12d',
  '0xa894953027be174fdc1b946f598b4e1957121cbe',
  '0xab0fbfbc4e9f80a04ae446b89229baa984154089',
  '0xab2d93ffa7eca20228ea17c151ef41fe33f6cb77',
  '0xac1f75f6a89acdf98a6849524c24f23f7a51b190',
  '0xad00786c2ba76f08c92e7847456015728f98ac56',
  '0xad1d3be19819427df677b74dc848ded17bd23563',
  '0xae6a21cf1bbcff4e6b1338d3f08658d4def24f2f',
  '0xafa008a74e897e6760aa0038362cca2748b7273e',
  '0xafacfe1912c51c4132303212d5a23c7edb36d6ba',
  '0xb1733f17d576c6120c0d3f9d88caa61ce1717e2f',
  '0xb4d8c89a0779193315066a08fa25a7c33b096d1b',
  '0xb6c2c45becd0a8a08616b066ffee26a4bf1f456a',
  '0xb6d14bdea2d18e3a707db02201ef01dcaa74f0de',
  '0xb765c087433df7b9a3a19d158e614b9367229a96',
  '0xb76ac15065849e130ee44353cd258315f3f5bcaa',
  '0xb80930d9d043990e1d9ec45fbb85fc49f21d4225',
  '0xb8176e70ec1a15b72f0ba619f572a9323a4dd6b9',
  '0xb81fccaebe521aa388cc4c5b21d520a8149e2237',
  '0xb84e4da652a21470fe0c3de6e5a5f2a20b764efb',
  '0xba04ba0241a416acd9408595301288980596b910',
  '0xbc8b0543d6097662b324838d758a3aeed9664275',
  '0xbc95f656f71570d4bed0381890fd1b9e3ee9570a',
  '0xbf07bcdb662583a07381b703f78a372250479039',
  '0xbff75c3ef6d5e2ae5fea2efdd0deb6bda93f42a1',
  '0xc02bb5ce45d748cf387ea4d0bb326ca2d5654893',
  '0xc1856fa22a3cdaf1ed8fd471b613d3a1f990fe40',
  '0xc1c14eaf3ba23a66a180ecd9a8a8ac2c47f18a2f',
  '0xc3e21bfcecb6a71294202a14c6638bed059ff886',
  '0xc4687adcb42ab37039fec02cb53359a6c1e1bb33',
  '0xc4f49b22ee7d3da79f7312e36f87c976d666f05c',
  '0xc5a2714c4197397dbeadd1f44497c76a259cf22a',
  '0xc839b6c61352b6d4dd0700a57f78bb60c58bcbe3',
  '0xc84055ed61e4ed8a985c4a5026e0dce5a61facb8',
  '0xcb0d6ed2ee85f28572ea5a447737b9577ed107e1',
  '0xcb3615c39ec124c340200ffeeb753dc284ff57ee',
  '0xcc562be103c8b8747968dd3865bc6ac51e958c6a',
  '0xcd90e9ec818262dda7c03302ebd274664c687ec6',
  '0xce26b36cf48fe9849a41b8483995a289558ebb80',
  '0xce558a1ce2fc9d8500442c68520c228553af7154',
  '0xcf5186ea109cc4d9dc2446e4568d15a592f91658',
  '0xcfb90fadab3e060ba22b5be68f887eefd8febafd',
  '0xd00edffdeff164b691c496df17bd4f97e8d6e607',
  '0xd14bc457d10a8014733129c70c75dad734588dd4',
  '0xd2627ed6b63b9a3d77097905f3558840710a008f',
  '0xd47b700c5c60429ca726496e8c28f6400019431f',
  '0xd4a3374a3d9c1b54beefb9b71e2fea42e0737d9c',
  '0xd5f9f8e5fc2a3e469e1b66c57e3170f20d24a2e2',
  '0xd7befcd7d167ba6e8bc7e7f6e64c9e8c4fe722f7',
  '0xd93a2c745ffa0f28f1c9628844964d2bbe6f8bce',
  '0xda4824d234e84d1b742af9326d6016a9e9695c48',
  '0xda949de6ad7535425f2c90ab68f699dcf6565b9d',
  '0xdc39167b80874765a334be78a378417bb42aae26',
  '0xdd057807d0172a3364373185e56ab956765b29be',
  '0xde26f63da8777661ad007b081fa62264cc8da604',
  '0xe08e6e6ed0f3c88cb31d3180fd531f55dc3ddb3b',
  '0xe1ec39fba68c0fc0f7f892cc73bfdc0c6fea4921',
  '0xe285e244ec692555fade065a67028dccf3a8b652',
  '0xe37eb15dd19eaa1235249baf5dc977806250f616',
  '0xe3828521df5e5ad36f72f2a04bdcfb7bc7d65c30',
  '0xe4aef3d83d53f37ef7b06db4482a542613f0e57f',
  '0xe539cd875dc8424e3b33e30dbbc67215494c1163',
  '0xe5a3c7e7e3807b12c70910b85c964b5a0f3c2830',
  '0xe6c3b06e54289814ae7b21efad78439b541a9df6',
  '0xe6eac10d3bd9176467d4876c7fb93c0ae27634b6',
  '0xe8c0e16d000aa9546a5ab5fea52f90c453ca5f6b',
  '0xe91e102fc9beb76cc7cda913f8e4904990e81930',
  '0xea866d0b22df15c2a90ec5982097ac8061597d7c',
  '0xeb873126235e8e19b88acf66ee6189f9fd48083c',
  '0xebd1f738f56e4946ba9c86b41c658145cf14be11',
  '0xec7bdba607b9719cbed9b67a13d97d2fede27c24',
  '0xef9e87d8cb60b12d22b152df5fff2d43e506fa28',
  '0xf095c636b9e8ed70826762df616dde817cb9b04b',
  '0xf0b70a1fe9403f7f383c8213bdb21764722d7c66',
  '0xf277aea0bcdf2f46d94dcb41db0805a266481416',
  '0xf2bd5d9477313bd8254cdc07017ff63071e8e3fe',
  '0xf48a7ebba329bddebd24bdc61565e09a2a2b3d76',
  '0xf5a877921ab0e74f5e260e9b695d48ed32f23262',
  '0xf63d8a0378cbab34657a6564637f78b9d8507b6a',
  '0xf9c1d133c7c670ed638e466de1e3cfa47f2e169f',
  '0xfc858692403432075e31d6c3de5b7a610c0816e0',
  '0xfd48023424054ce5d8a77bec6abdec2b679c6f7a',
  '0xfe029ff6043045fa67e832efd66519f5e753586c',
  '0xfebbb1ce1fb2451b5dad00892b2c60a6b86fd43c',
]

const blacklistedPools = [
  '0x877704326c9b8fe08eb5c92f6b0a75fcc3287ff6', // SolvBTC-xSolvBTC - no trading activities
]

async function getPools(api) {
  const pools = new Set(seedPools)
  const cached = (await getCache('sailor-finance', 'sei'))?.pools ?? []
  cached.forEach(pool => pools.add(pool.toLowerCase()))

  const isCurrentRun = !api.timestamp || (Date.now() / 1e3 - api.timestamp) < 3600
  if (!isCurrentRun) return [...pools]

  try {
    const toBlock = await api.getBlock()
    // Public Sei RPCs cap eth_getLogs at 2,000 blocks and only retain a short recent window.
    const fromBlock = Math.max(1, toBlock - 30000)
    for (let start = fromBlock; start <= toBlock; start += 999) {
      const end = Math.min(toBlock, start + 998)
      const logs = await getLogs({
        api,
        target: factory,
        fromBlock: start,
        toBlock: end,
        eventAbi: poolCreated,
        onlyArgs: true,
        skipCache: true,
      })
      logs.forEach(log => pools.add(log.pool.toLowerCase()))
    }
    if (pools.size > cached.length) await setCache('sailor-finance', 'sei', { pools: [...pools] })
  } catch (e) {
    console.log('sailor-finance: recent PoolCreated logs unavailable, using known pools:', e?.message ?? e)
  }

  return [...pools]
}

async function tvl(api) {
  const pools = await getPools(api)
  const [factories, token0s, token1s] = await Promise.all([
    api.multiCall({ abi: 'address:factory', calls: pools, permitFailure: true }),
    api.multiCall({ abi: 'address:token0', calls: pools, permitFailure: true }),
    api.multiCall({ abi: 'address:token1', calls: pools, permitFailure: true }),
  ])
  const ownerTokens = pools
    .map((pool, i) => {
      if (!factories[i] || factories[i].toLowerCase() !== factory) return null
      const tokens = [token0s[i], token1s[i]].filter(Boolean)
      if (tokens.length !== 2) return null
      return [tokens, pool]
    })
    .filter(Boolean)
  return sumTokens2({ api, ownerTokens, blacklistedOwners: blacklistedPools })
}

module.exports = {
  methodology: 'Token balances in Sailor V3 pools on Sei. Pools are the factory pools verified on-chain, plus any newer pools found in recent PoolCreated logs.',
  sei: { tvl },
}
