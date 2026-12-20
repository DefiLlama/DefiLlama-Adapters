const { getConfig, getCache, setCache, } = require('../cache')
const { getEnv } = require('../env')
const { get, post } = require('../http')
const sdk = require('@defillama/sdk')

const abi = { getQualifiedUserInfo: 'function getQualifiedUserInfo(address _user) view returns ((bool locked, string depositAddress, string withdrawalAddress) info)' }

const bs58 = require('bs58').default || require('bs58')
const crypto = require('crypto')
const sha256 = b => crypto.createHash('sha256').update(b).digest()

const BECH32_CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l'

function isValidBech32Mainnet(addr) {
  if (!/^bc1(?:q[02-9ac-hj-np-z]{38}|[qp][02-9ac-hj-np-z]{58})$/.test(addr)) return false
  const data = [...addr.slice(3)].map(c => BECH32_CHARSET.indexOf(c))
  const values = [3, 3, 0, 2, 3, ...data] // hrpExpand('bc')
  const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]
  let chk = 1
  for (const v of values) {
    const top = chk >> 25
    chk = ((chk & 0x1ffffff) << 5) ^ v
    for (let i = 0; i < 5; i++) if ((top >> i) & 1) chk ^= GEN[i]
  }
  return (data[0] === 0 && chk === 1) || (data[0] === 1 && chk === 0x2bc830a3)
}

function isValidBitcoinAddress(addr) {
  if (typeof addr !== 'string') return false
  if (addr.startsWith('bc1')) return isValidBech32Mainnet(addr)
  try {
    const decoded = Buffer.from(bs58.decode(addr))
    if (decoded.length !== 25) return false
    return sha256(sha256(decoded.subarray(0, 21))).subarray(0, 4).equals(decoded.subarray(21))
  } catch (e) {
    return false
  }
}

// P2WPKH (bech32, BIP173) address of a 64 byte uncompressed secp256k1 public key (x || y)
function p2wpkhAddress(pubKey) {
  const key = Buffer.from(pubKey.replace(/^0x/, ''), 'hex')
  if (key.length !== 64) throw new Error(`unexpected public key length: ${key.length}`)
  const compressed = Buffer.concat([Buffer.from([key[63] & 1 ? 3 : 2]), key.subarray(0, 32)])
  const hash160 = crypto.createHash('ripemd160').update(sha256(compressed)).digest()
  const words = [0] // witness version 0
  let acc = 0, bits = 0
  for (const byte of hash160) {
    acc = (acc << 8) | byte
    bits += 8
    while (bits >= 5) {
      bits -= 5
      words.push((acc >> bits) & 31)
    }
  }
  const hrp = 'bc'
  const values = [...[...hrp].map(c => c.charCodeAt(0) >> 5), 0, ...[...hrp].map(c => c.charCodeAt(0) & 31), ...words, 0, 0, 0, 0, 0, 0]
  const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]
  let chk = 1
  for (const v of values) {
    const top = chk >> 25
    chk = ((chk & 0x1ffffff) << 5) ^ v
    for (let i = 0; i < 5; i++) if ((top >> i) & 1) chk ^= GEN[i]
  }
  chk ^= 1
  const checksum = Array.from({ length: 6 }, (_, i) => (chk >> (5 * (5 - i))) & 31)
  const CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l'
  return `${hrp}1${[...words, ...checksum].map(i => CHARSET[i]).join('')}`
}

const COINBASE_POR_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'application/json',
}

const fetchCoinbasePoR = (asset) => getConfig(
  `coinbase-${asset}-proof-of-reserves`,
  undefined,
  {
    fetcher: () => get(`https://www.coinbase.com/${asset}/proof-of-reserves.json`, {
      headers: COINBASE_POR_HEADERS,
    }),
  }
)

module.exports = {
  btcfi_cdp: async () => {
    const target = "0x0000000000000000000000000000000000000100";
    const api = new sdk.ChainApi({ chain: 'bfc' })
    const round = await api.call({ abi: 'uint32:current_round', target })

    const utxoVault = await api.call({ abi: 'function registration_info(address target, uint32 pool_round) view returns (address, string, string, address[], bytes[])', target, params: [target, round] })
    const vault = await api.call({ abi: 'function vault_addresses(uint32 pool_round) view returns (string[])', target, params: round });
    vault.push(utxoVault[2])

    return vault
  },
  bedrock: async () => {
    const API_URL = 'https://bedrock-datacenter.rockx.com/data/tvl/reserve_address.json'
    const { btc } = await getConfig('bedrock.btc_address', API_URL)
    return btc
  },
  exsatCreditStaking: async () => {
    const response = await post('https://rpc-us.exsat.network/v1/chain/get_table_rows', {
      json: true,
      code: "custody.xsat",
      scope: "custody.xsat",
      table: "custodies",
      limit: "100",
      show_payer: true
    })
    return response.rows.map(row => row.data.btc_address);
  },
  fbtc: async () => {
    const api = new sdk.ChainApi({ chain: 'ethereum' })
    const staticAddresses = await getConfig('fbtc', undefined, {
      fetcher: async () => {
        const token = getEnv('FBTC_ACCESS_TOKEN')
        const { result } = await get('https://fbtc.phalcon.blocksec.com/api/v1/extension/fbtc-reserved-addr', {
          headers: {
            'access-token': token
          }
        })
        return result.map(r => r.address)
      }
    })

    const users = await api.call({ abi: 'address[]:getQualifiedUsers', target: '0xbee335BB44e75C4794a0b9B54E8027b111395943' })
    const userInfos = await api.multiCall({ abi: abi.getQualifiedUserInfo, target: '0xbee335BB44e75C4794a0b9B54E8027b111395943', calls: users })
    userInfos.forEach(i => staticAddresses.push(i.depositAddress))
    return Array.from(new Set(staticAddresses))
  },

  wbtc: async () => {
    const owners = await getConfig('wbtc/custody-addresses', undefined, {
      fetcher: async () => {
        const { data: { natives } } = await get('https://openapi.wbtc.network/public/v1/chains')
        const addresses = new Set()
        const failed = []
        for (const { chainKey } of natives) {
          try {
            const { result } = await get(`https://wbtc.network/api/chain/${chainKey}/token/wbtc/addresses`)
            result.filter(i => i.chain === 'btc' && i.type === 'custodial' && isValidBitcoinAddress(i.address))
              .forEach(i => addresses.add(i.address))
          } catch (e) {
            failed.push(chainKey)
            sdk.log('wbtc: skipping chain', chainKey, e.message)
          }
        }
        if (!addresses.size) throw new Error('wbtc: feed returned no custody addresses')
        // the eth feed alone carries ~95% of the addresses, so a failed chain must not overwrite a good cache
        const prior = await getCache('config-cache', 'wbtc/custody-addresses')
        if (failed.length && Array.isArray(prior) && addresses.size < prior.length * 0.9)
          throw new Error(`wbtc: ${failed.join(', ')} failed and list shrank ${prior.length} -> ${addresses.size}, keeping cache`)
        return [...addresses]
      }
    })
    if (!owners.length) throw new Error('wbtc: no custody addresses available')
    return owners
  },

  b14g: async () => {

    return getConfig('b14g/bit-addresses', undefined, {
      fetcher: async () => {
        const btcInCorechainTxHashLockApi = 'https://api.b14g.xyz/restake/marketplace/defillama/btc-tx-hash'
        const { data: { result } } = await get(btcInCorechainTxHashLockApi)
        const btcInBabylonGenesisTxHashLockApi = 'https://api.b14g.xyz/babylon-costaking/order/defillama/btc-tx-hash'
        const resultInBabylonGenesis = await get(btcInBabylonGenesisTxHashLockApi)

        const hashes = result.map(r => r.txHash).concat(resultInBabylonGenesis.map(r => r.txHash))
        const hashMap = await getCache('b14g/hash-map', 'core',) ?? {}
        for (const hash of hashes) {
          if (hashMap[hash]) continue;
          const addresses = []
          const tx = await get(`https://mempool.space/api/tx/${reserveBytes(hash.slice(2))}`)
          let vinAddress = tx.vin.map(el => el.prevout.scriptpubkey_address);
          tx.vout.forEach(el => {
            if (el.scriptpubkey_type !== "op_return" && !vinAddress.includes(el.scriptpubkey_address)) {
              addresses.push(el.scriptpubkey_address)
            }
          })
          hashMap[hash] = addresses
        }
        await setCache('b14g/hash-map', 'core', hashMap)
        return [...new Set(Object.values(hashMap).flat())]
      }
    })

    function reserveBytes(txHashTemp) {
      let txHash = ''
      if (txHashTemp.length % 2 === 1) {
        txHashTemp = '0' + txHashTemp
      }
      txHashTemp = txHashTemp.split('').reverse().join('')
      for (let i = 0; i < txHashTemp.length - 1; i += 2) {
        txHash += txHashTemp[i + 1] + txHashTemp[i]
      }
      return txHash
    }
  },
  coffernetwork: async () => {

    return getConfig('coffer-network-v0.1', undefined, {
      fetcher: async () => {
        const { data: { addresses, } } = await get('https://aapi.coffer.network/v1/stats/addresses?network=mainnet')
        return addresses
      }
    })
  },

  lombard: async () => {
    const API_URL = 'https://mainnet.prod.lombard.finance/api/v1/addresses'
    const BATCH_SIZE = 1000
    const blacklisted = new Set([ // blacklisted addresses , using the corresponding amount in LFBTC here 0x838f0c257ab27856ee9be57f776b186140834b58 , token : 0xfe4ecd930a1282325aef8e946f17c0e25744de45
      'bc1phz9f27wshtset37f96xl266w9zaq0wdmls749qad2rj3zz4zc8psmgts3w',
      'bc1pkzlqekjjylsrt9eh57pcd8ynz5w4jv6k3wlj39x8y59fhm4pjdxs9xvs46',
      'bc1pntj998mddtc4ketfvh8jhvn4tgrvv5870hsfpwhttxwtgv4mrvmqmr6s3f',
      'bc1pt3rf4ml95sfc8svqjtl8d6h5hjkej60ruvtfry44g35uchjt2seqxx7tfm',
      'bc1pwffr0etqcg3awczl6lfs4dne987y64rgnnael577yj02jvuvnrssqyxdsj',
    ])

    return getConfig('lombard', undefined, {
      fetcher: async () => {
        let allAddresses = [];
        let offset = 0;
        let batchNumber = 1;
        let hasMore = true;

        while (hasMore) {
          const { addresses: data, has_more } = await get(`${API_URL}?limit=${BATCH_SIZE}&offset=${offset}`);
          if (!Array.isArray(data)) throw new Error(`lombard: bad address page at offset ${offset}`)
          if (has_more && data.length < BATCH_SIZE)
            throw new Error(`lombard: short page (${data.length}) at offset ${offset} with has_more set`)
          const newAddresses = data.map(a => a.btc_address);

          allAddresses.push(...newAddresses);
          sdk.log(`Batch ${batchNumber} completed: ${newAddresses.length} addresses`);

          hasMore = has_more;
          offset += BATCH_SIZE;
          batchNumber++;
        }

        return allAddresses.filter(i => !blacklisted.has(i))
      }
    })
  },
  solvBTCLST: async () => {
    const API_URL = 'https://raw.githubusercontent.com/solv-finance/solv-protocol-defillama/refs/heads/main/bitcoin.json'
    return Object.values(await getConfig('solv-protocol/solv-btc-lst', API_URL)).flat();
  },
  pumpBTC: async () => {
    const API_URL = 'https://dashboard.pumpbtc.xyz/api/dashboard/asset/tokenowners'
    return getConfig('pumpbtc/v2', undefined, {
      fetcher: async () => {
        const { data } = await get(API_URL)
        return data.bitcoin.owners
      }
    })
  },
  tBTC: async () => {
    // return [
    //   "bc1qr5laxd2pyptae847tt32qddujtws305s8ej278",
    //   "bc1qwetfspn7fp4dgsh44y4dzwx5y8e3tlc7v0mhf5",
    //   "bc1qprkyx79jxvpe69mewfmlat8ydavuth95ppec5m",
    //   "bc1q63r464arzp9709tqc2z3hkmcna0lrmzv7sekl5",
    //   "bc1q0w68p8gh5egxjjd9edlyqkncns7veexcurqut9",
    //   "bc1qlgtalpnsfqsc6wxdm6uvjjdd9ujgq0a8x4yslh",
    //   "bc1qpdx8zrkjsjd8mjhaznnz0atz6v9f2upda9xgyn",
    //   "bc1qtd8mplu4n7evnmzqtrtt7ljs0rl00th42kcgj5",
    //   "bc1qyghykrhmkk5ztn4l5pjaqywpsxkg6e9rdm22mt",
    //   "bc1q04phgdeyx7nneh2ux4ynxhew4vwqfduk3wt6hc"
    // ]
    // api.tbtcscan.com was retired, each wallet registry group of the Threshold subgraph is a tBTC wallet
    return getConfig('tbtc/subgraph-wallets', undefined, {
      fetcher: async () => {
        const query = `query { randomBeaconGroups(first: 1000, orderBy: createdAt, orderDirection: desc) { id isWalletRegistry groupPublicKey { pubKey } } }`
        const { data, errors } = await post('https://api.threshold.network/subgraph/mainnet', { query })
        const groups = data?.randomBeaconGroups
        if (errors?.length || !groups?.length) throw new Error('tbtc: bad subgraph response')
        if (groups.length >= 1000) throw new Error('tbtc: 1000 groups reached, add pagination')
        return groups.filter(i => i.isWalletRegistry).map(i => p2wpkhAddress(i.groupPublicKey.pubKey))
      }
    })
  },
  exsatBridge: async () => {
    const API_URL = 'https://raw.githubusercontent.com/exsat-network/exsat-defillama/refs/heads/main/bridge-bitcoin.json'
    const API2_URL = 'https://rpc-us.exsat.network/v1/chain/get_table_rows'

    const config = await getConfig('exsat', API_URL)
    const custody_addresses = config['custody_addresses'];
    const custody_ids = config['custody_ids'];
    const owners = [...custody_addresses];

    for (let custody_id of custody_ids) {
      let lower_bound = null;
      let hasMore = true;

      while (hasMore) {
        const response = await post(API2_URL, {
          "json": true,
          "code": "brdgmng.xsat",
          "scope": custody_id,
          "table": "addrmappings",
          "lower_bound": lower_bound,
          "upper_bound": null,
          "index_position": 1,
          "key_type": "",
          "limit": "100",
          "reverse": false,
          "show_payer": true
        });

        const addrs = response.rows.map(row => row.data.btc_address);
        owners.push(...addrs);

        hasMore = response.more;
        lower_bound = response.next_key;
      }
    }
    return owners
  },
  dlcLink: async () => {
    const config = await getConfig('dlc-link', 'https://api.dlc.link/v1/ibtc/proof-of-reserve')
    const addresses = []
    config.chains.forEach(c => {
      addresses.push(...(c.vaultAddresses ?? []))
    })
    return addresses
  },
  solvBTC: async () => {
    const API_URL = 'https://raw.githubusercontent.com/solv-finance/solv-protocol-defillama/refs/heads/main/solvbtc.json'
    const res = await getConfig('solv-protocol/solv-btc-non-lst', API_URL)
    return res.bitcoin
  },

  btnx: async () => {
    const staticAddresses = await getConfig('btnx', undefined, {
      fetcher: async () => {
        const data = await get('https://sidecar.botanixlabs.com/api/addressList')
        return data.map(address => address)
      }
    })

    return Array.from(new Set(staticAddresses))
  },
  zeusZBTC: async () => {
    // indexer.zeuslayer.io is gone; reserve addresses from https://zeusnetwork.xyz/developers/bitcoin-on-chain-por-hioggkgl
    return [
      'bc1p698gf9gm8j34gvars97j6spsgrlxlhvyfajt2tsz2vnw9fcat9cqjcjn4v', // Zeus Foundation (Guardian)
      'bc1p96utmwdngv3xwdn90d7wg4tyqke70fs6js8ajgqkk89zn08z8d5q8xzchd', // Mechanism Capital (Guardian)
      'bc1pd46txhc0a3t8juc2r4njyuk4rv3099dcn039ny0hzgt24tgx3qlszg5e6f', // Animoca Ventures (Guardian)
      'bc1p795t8whcfpl6uyxj38enzt43cg8scphrgvn2e79y3xgflv6s6nrsrmudk6', // Anagram (Guardian)
      'bc1pq7pr972ckfwrwrprqw5en54ytr58jndcaafr780hm35ttz4ekmas3fctx4', // Axia8 (Guardian)
      'bc1qlw9h7fspehfvrgyhnr334936y2x6vurw7svxq3', // Institutional #1
      'bc1purewdvplqykhwp90fenpqjd0sksw7uzvuwxv9guffkf0ma7hurtsys9ey0', // guardian reserves were swept here on 2025-11-18, pays out redemptions
    ]
  },
  binanceFetcher: async () => {
    const staticAddresses = await getConfig('binance-cex/btc', undefined, {
      fetcher: async () => {
        const { data } = await get('https://www.binance.com/bapi/apex/v1/public/apex/market/por/address')
        return data.filter(i => i.network === 'BTC').map(item => item.address)
      }
    })
    // listed in Binance PoR snapshot (2026-10-31, Ceffu custody) but missing from the PoR api
    const extraAddresses = ['bc1qcpkpym5d3k4pjgz9dwk3xnasefgshd3nq5js0s']
    return Array.from(new Set([...staticAddresses, ...extraAddresses]))
  },
  vishwa: async () => {
    const staticAddresses = await getConfig('vishwa', undefined, {
      fetcher: async () => {
        const { data } = await get('https://vault.vishwalab.com/vapi/btc/address')
        return data
      }
    })
    return Array.from(new Set(staticAddresses))
  },
  yala: async () => {
    const staticAddresses = await getConfig('yala/bitcoin', undefined, {
      fetcher: async () => {
        const data = await get('https://raw.githubusercontent.com/yalaorg/yala-defillama/refs/heads/main/config.json')
        return data.bitcoin
      }
    })
    return Array.from(new Set(staticAddresses))
  },
  symbiosis: async () => {
    return getConfig('symbiosis/bitcoin-portal-addresses', undefined, {
      fetcher: async () => {
        const { addresses } = await get('https://api.symbiosis.finance/crosschain/v2/bitcoin-portal-addresses')
        return addresses
      }
    })
  },
  teleswap: async () => {
    const  { data: { lockers } } = await getConfig('teleswap/bitcoin', 'https://api.teleportdao.xyz/api/v1/teleswap/lockers/')
    return lockers.filter(l => l.type === 'BTC').map(l => l.sourceAddress)
  },
  rskBridge: async (api) => {
    return getConfig('rsk-bridge', undefined, {
      fetcher: async () => {
        api = new sdk.ChainApi({ chain: 'rsk', timestamp: api?.timestamp })
        await api.getBlock()
        const addr = await api.call({  abi: 'string:getFederationAddress', target:'0x0000000000000000000000000000000001000006' })
        return [addr]
      }
    })
  },
  zenrock: async () => {
    const ZRCHAIN_WALLETS_API = 'https://api.diamond.zenrocklabs.io/zrchain/treasury/zenbtc_wallets';
    const ZENBTC_PARAMS_API = 'https://api.diamond.zenrocklabs.io/zenbtc/params';
    const ZRCHAIN_KEY_BY_ID_API = 'https://api.diamond.zenrocklabs.io/zrchain/treasury/key_by_id';

    // Always use latest addresses since wallets are only added, never removed.
    // The balance checker will use the historical timestamp to get correct balances.
    return getConfig('zenrock/addresses', undefined, {
      fetcher: async () => {
        async function getBitcoinAddresses() {
          const btcAddresses = [];
          let nextKey = null;

          while (true) {
            let url = ZRCHAIN_WALLETS_API;
            if (nextKey) {
              url += `?pagination.key=${encodeURIComponent(nextKey)}`;
            }
            const data = await get(url);
            if (data.zenbtc_wallets && Array.isArray(data.zenbtc_wallets)) {
              for (const walletGroup of data.zenbtc_wallets) {
                if (walletGroup.wallets && Array.isArray(walletGroup.wallets)) {
                  for (const wallet of walletGroup.wallets) {
                    if (wallet.type === 'WALLET_TYPE_BTC_MAINNET' && wallet.address) {
                      btcAddresses.push(wallet.address);
                    }
                  }
                }
              }
            }
            if (data.pagination && data.pagination.next_key) {
              nextKey = data.pagination.next_key;
            } else {
              break;
            }
          }
          return btcAddresses;
        }

        async function getChangeAddresses(paramsData) {
          if (!paramsData?.params?.changeAddressKeyIDs) {
            return [];
          }
          const changeAddresses = [];
          for (const keyID of paramsData.params.changeAddressKeyIDs) {
            const keyData = await get(`${ZRCHAIN_KEY_BY_ID_API}/${keyID}/WALLET_TYPE_BTC_MAINNET/`);
            if (keyData.wallets && Array.isArray(keyData.wallets)) {
              for (const wallet of keyData.wallets) {
                if (wallet.type === 'WALLET_TYPE_BTC_MAINNET' && wallet.address) {
                  changeAddresses.push(wallet.address);
                }
              }
            }
          }
          return changeAddresses;
        }

        async function getRewardsDepositAddress(paramsData) {
          const keyID = paramsData?.params?.rewardsDepositKeyID;
          if (!keyID) return [];
          const keyData = await get(`${ZRCHAIN_KEY_BY_ID_API}/${keyID}/WALLET_TYPE_BTC_MAINNET/`);
          if (keyData.wallets && Array.isArray(keyData.wallets)) {
            return keyData.wallets
              .filter(w => w.type === 'WALLET_TYPE_BTC_MAINNET' && w.address)
              .map(w => w.address);
          }
          return [];
        }

        const paramsData = await get(ZENBTC_PARAMS_API);
        const [btcAddresses, changeAddresses, rewardsAddresses] = await Promise.all([
          getBitcoinAddresses(),
          getChangeAddresses(paramsData),
          getRewardsDepositAddress(paramsData),
        ]);
        const allAddresses = [...btcAddresses, ...changeAddresses, ...rewardsAddresses];
        return allAddresses;
      }
    });
  },
  fetchCoinbasePoR,
  coinbasebtc: async () => {
    const { reserveAddresses = [] } = await fetchCoinbasePoR('cbbtc')
    return reserveAddresses.map(r => r.address).filter(Boolean)
  },
  coinbaseltc: async () => {
    const { reserveAddresses = [] } = await fetchCoinbasePoR('cbltc')
    return reserveAddresses.map(r => r.address).filter(Boolean)
  },
  bitsafeCBTC: async () => {
    // BitSafe publishes the CBTC (Canton) reserve addresses through its public API. Balances are NOT read
    // from that API: the addresses are only enumerated here and their BTC is read from the Bitcoin chain.
    const API_URL = 'https://api.mainnet.bitsafe.finance/cbtc/v1/address-calculation-data'
    const owners = await getConfig('bitsafe/cbtc-reserve-addresses', undefined, {
      fetcher: async () => {
        const data = await get(API_URL)
        if (data?.status !== 'ready' || data.bitcoin_network !== 'bitcoin')
          throw new Error('bitsafe cbtc: address feed is not ready for bitcoin mainnet')
        const chain = (data.chains ?? []).find(c => c.chain === 'canton-mainnet')
        const addresses = (chain?.addresses ?? []).map(a => a.address_for_verification)
        if (!addresses.length) throw new Error('bitsafe cbtc: feed returned no reserve addresses')
        // a partial reserve list would understate TVL, so one bad entry fails the whole fetch
        if (!addresses.every(isValidBitcoinAddress)) throw new Error('bitsafe cbtc: feed returned an invalid bitcoin address')
        return [...new Set(addresses)]
      }
    })
    if (!Array.isArray(owners) || !owners.length) throw new Error('bitsafe cbtc: no reserve addresses available')
    return owners
  },
  circleBTC: async (seed = []) => {
    // Circle's cirBTC page (Webflow CMS) caps its reserve table at 100 rows, so UTXO rotation can push
    // still-funded reserve addresses off the live page. Union live published addresses with cached & seeded ones.
    const live = await getConfig('circle-btc/live-addresses', undefined, {
      fetcher: async () => {
        const html = await get('https://www.circle.com/cirbtc')
        const matches = (typeof html === 'string' ? html : '').match(/\b(?:bc1(?:q[02-9ac-hj-np-z]{38}|[qp][02-9ac-hj-np-z]{58})|[13][a-km-zA-HJ-NP-Z1-9]{25,34})\b/g) || []
        const valid = [...new Set(matches.filter(isValidBitcoinAddress))]
        if (!valid.length) throw new Error('circle-btc: no reserve addresses found on circle.com/cirbtc')
        return valid
      }
    })
    const cached = await getCache('circle-btc', 'addresses')
    const cachedList = Array.isArray(cached) ? cached : []
    const cachedSet = new Set(cachedList)
    const merged = [...new Set([...(Array.isArray(seed) ? seed : []), ...cachedList, ...(Array.isArray(live) ? live : [])])]
    if (merged.some(a => !cachedSet.has(a)))
      await setCache('circle-btc', 'addresses', merged)
    return merged
  },
}
