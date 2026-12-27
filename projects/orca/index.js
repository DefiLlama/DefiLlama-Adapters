const { getProvider, sumTokens2, exportDexTVL, transformBalances, blacklistedTokens_default, } = require('../helper/solana')
const { Program, AnchorProvider } = require("@project-serum/anchor");
const sdk = require('@defillama/sdk')
const { Connection, PublicKey } = require('@solana/web3.js')
const { sliceIntoChunks } = require('../helper/utils')
const { getCache, setCache } = require('../helper/cache')
const { getLowValueCache } = require('../helper/cache/lowValue')

// const eclipseRpc = 'https://eclipse.helius-rpc.com'
const eclipseRpc = 'https://mainnetbeta-rpc.eclipse.xyz'

async function eclipseTvl (api) {
  const connection = new Connection(eclipseRpc)
  const provider = new AnchorProvider(connection, getProvider(api.chain).wallet)
  const programId = new PublicKey('whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc')
  const program = new Program(whirpoolIDL, programId, provider)

  const rawAccounts = await connection.getProgramAccounts(programId, {
    filters: [{ dataSize: 653 }],
  })

  const whirlpools = rawAccounts.map(({ account }) =>
    program.account.whirlpool.coder.accounts.decode('whirlpool', account.data)
  )

  const tokenAccounts = whirlpools.flatMap(({ tokenVaultA, tokenVaultB }) => [tokenVaultA, tokenVaultB])
  return sumTokens2({ tokenAccounts, api })
}

const WHIRLPOOL_PROGRAM_ID = 'whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc'
const blacklistedTokens = new Set(blacklistedTokens_default)

// Whirlpool account (dataSize=653), we slice bytes 49-245 to get liquidity and the vaults
const LIQUIDITY_OFFSET = 49
const VAULT_A_OFFSET = 133
const SLICE_LEN = 196
// original_offset - LIQUIDITY_OFFSET
const VAULT_A_IN_SLICE = 84
const VAULT_B_IN_SLICE = 164
// circumvent RPC scan-limit on getProgramAccounts
const PREFIX_BUCKETS = 256
const SWEEP_CONCURRENCY = 4
const BALANCE_CONCURRENCY = 3
const MAX_SWEEP_PER_RUN = 32

async function fetchPrefix(chain, prefix, { retries = 2, timeout = 30000 } = {}) {
  const accounts = await sdk.chains.svm.getProgramAccounts({
    chain,
    programId: WHIRLPOOL_PROGRAM_ID,
    filters: [
      { dataSize: 653 },
      { memcmp: { offset: VAULT_A_OFFSET, bytes: Buffer.from([prefix]).toString('base64'), encoding: 'base64' } },
    ],
    dataSlice: { offset: LIQUIDITY_OFFSET, length: SLICE_LEN },
    retries,
    timeout,
  })

  const pools = []
  for (const { account } of accounts) {
    const d = Buffer.from(account.data[0], 'base64')
    // ~half of all whirlpools have no in-range liquidity and hold <1% of the value, skip them
    if (d.readBigUInt64LE(0) === 0n && d.readBigUInt64LE(8) === 0n) continue
    pools.push([
      new PublicKey(d.subarray(VAULT_A_IN_SLICE, VAULT_A_IN_SLICE + 32)).toBase58(),
      new PublicKey(d.subarray(VAULT_B_IN_SLICE, VAULT_B_IN_SLICE + 32)).toBase58(),
    ])
  }
  return pools
}

// The whirlpool list ([vaultA, vaultB] of every pool with liquidity) is kept per prefix bucket and a bucket is swept
// again every SWEEP_EVERY seconds, capped at MAX_SWEEP_PER_RUN cached buckets per run (oldest first). Capping prevents
// a timeout loop when many or all buckets expire together (e.g. after downtime) and automatically re-staggers buckets
// across subsequent runs. On a cold cache, missing buckets are checkpointed in chunks so progress is never lost.
const SWEEP_EVERY = 12 * 3600
async function getWhirlpools(api) {
  const now = Math.floor(Date.now() / 1000)
  const cache = await getCache('orca', 'whirlpool-vaults')
  const buckets = cache.buckets ?? {}

  const allPrefixes = Array.from({ length: PREFIX_BUCKETS }, (_, i) => i)
  const missing = allPrefixes.filter(prefix => !buckets[prefix])
  const expired = allPrefixes
    .filter(prefix => buckets[prefix] && now - buckets[prefix][0] >= SWEEP_EVERY)
    .sort((a, b) => buckets[a][0] - buckets[b][0])
    .slice(0, MAX_SWEEP_PER_RUN)

  let swept = 0
  const sweepBatch = async (prefixes, isCold) => {
    let batchUpdated = 0
    await sdk.util.runInPromisePool({
      concurrency: SWEEP_CONCURRENCY,
      items: prefixes,
      processor: async (prefix) => {
        let pools
        try {
          pools = await fetchPrefix(api.chain, prefix, isCold ? { retries: 4, timeout: 60000 } : { retries: 2, timeout: 30000 })
        } catch (e) {
          if (!buckets[prefix]) throw e
          return sdk.log(`orca: sweep of bucket ${prefix} failed, using the stored list`, e.message)
        }
        buckets[prefix] = [isCold ? now - Math.floor(Math.random() * SWEEP_EVERY) : now, pools]
        batchUpdated++
        swept++
      },
    })
    if (batchUpdated) await setCache('orca', 'whirlpool-vaults', { buckets })
  }

  for (const chunk of sliceIntoChunks(missing, MAX_SWEEP_PER_RUN)) {
    await sweepBatch(chunk, true)
  }
  if (expired.length) await sweepBatch(expired, false)

  sdk.log(`orca: swept ${swept} of ${PREFIX_BUCKETS} buckets (${missing.length} cold, ${expired.length} expired)`)
  return Object.values(buckets).flatMap(([, pools]) => pools)
}

async function tvl(api) {
  const pools = await getWhirlpools(api)
  const vaultB = Object.fromEntries(pools)
  const vaultAs = Object.keys(vaultB)

  // ~80k pools with liquidity, 2 token accounts each, and ~97% hold <$100:
  // a pool worth under $100 is stored with its priced balances, counted from the store, and read again once a week
  const tokenBalances = {}
  const lowValue = await getLowValueCache({
    api: { chain: api.chain, timestamp: api.timestamp, add: (mint, amount) => sdk.util.sumSingleBalance(tokenBalances, mint, amount) },
    project: 'orca', key: 'whirlpools', ignoreUnpriced: true, checkpointEvery: 5000,
  })
  const pending = lowValue.filter(vaultAs)
  sdk.log(`orca: ${pools.length} whirlpools, ${pools.length - pending.length} counted from the low-value store, ${pending.length} to read`)

  // sumTokens2 reads token accounts one chunk at a time with a sleep in between, too slow for ~160k vaults
  // only the mint (0-32) and amount (64-72) of each token account are needed
  // chunkSize 98 = 49 pools per getMultipleAccounts call (under the 100-account RPC limit)
  for (const batch of sliceIntoChunks(pending, 5000)) {
    const accounts = batch.flatMap(vaultA => [vaultA, vaultB[vaultA]])
    const infos = await sdk.chains.svm.getAccounts({
      chain: api.chain,
      accounts,
      dataSlice: { offset: 0, length: 72 },
      chunkSize: 98,
      concurrency: BALANCE_CONCURRENCY,
    })
    const results = []
    batch.forEach((vaultA, i) => {
      const held = {}
      for (const info of [infos[2 * i], infos[2 * i + 1]]) {
        if (!info) continue
        const d = Buffer.from(info.data[0], 'base64')
        const mint = new PublicKey(d.subarray(0, 32)).toBase58()
        if (blacklistedTokens.has(mint)) continue
        sdk.util.sumSingleBalance(held, mint, d.readBigUInt64LE(64).toString())
      }
      results.push([vaultA, held])
    })
    await lowValue.record(results)
  }
  lowValue.keepOnly(vaultAs)
  await lowValue.save()
  return transformBalances({ tokenBalances, balances: api.getBalances(), chain: api.chain })
}

/* async function orcaPoolTvlViaConfig() {
  const tokenAccounts = []
  const v1ProgramId = 'DjVE6JNiYqPL2QXyCUUh8rNjHrbz9hXHNYt99MQ59qw1'
  const { pools } = await getConfig('orca/pools', 'https://api.orca.so/configs')
  Object.values(pools).forEach(i => {
    tokenAccounts.push(i.tokenAccountA)
    tokenAccounts.push(i.tokenAccountB)
  })
  return sumTokens2({ tokenAccounts, blacklistedTokens, })
} */

const orcaV1Tvl = exportDexTVL('DjVE6JNiYqPL2QXyCUUh8rNjHrbz9hXHNYt99MQ59qw1')
const orcaV2Tvl = exportDexTVL('9W959DqEETiGZocYWCQPaJ6sBmUzgfxXfqGeTEdp3aQP')

module.exports = {
  timetravel: false,
  solana: { tvl: sdk.util.sumChainTvls([orcaV1Tvl, orcaV2Tvl, tvl]) },
  eclipse: { tvl: eclipseTvl },
  isHeavyProtocol: true,
  hallmarks: [
    ['2021-08-10', "Token+LM launch"],
    ['2022-11-08', "FTX collapse"]
  ]
};

const whirpoolIDL = {
  version: '0.2.0',
  name: 'whirlpool',
  instructions: [],
  accounts: [
    {
      name: 'whirlpoolsConfig',
      type: {
        kind: 'struct',
        fields: [
          {
            name: 'feeAuthority',
            type: 'publicKey'
          },
          {
            name: 'collectProtocolFeesAuthority',
            type: 'publicKey'
          },
          {
            name: 'rewardEmissionsSuperAuthority',
            type: 'publicKey'
          },
          {
            name: 'defaultProtocolFeeRate',
            type: 'u16'
          }
        ]
      }
    },
    {
      name: 'whirlpool',
      type: {
        kind: 'struct',
        fields: [
          {
            name: 'whirlpoolsConfig',
            type: 'publicKey'
          },
          {
            name: 'whirlpoolBump',
            type: {
              array: [
                'u8',
                1
              ]
            }
          },
          {
            name: 'tickSpacing',
            type: 'u16'
          },
          {
            name: 'tickSpacingSeed',
            type: {
              array: [
                'u8',
                2
              ]
            }
          },
          {
            name: 'feeRate',
            type: 'u16'
          },
          {
            name: 'protocolFeeRate',
            type: 'u16'
          },
          {
            name: 'liquidity',
            type: 'u128'
          },
          {
            name: 'sqrtPrice',
            type: 'u128'
          },
          {
            name: 'tickCurrentIndex',
            type: 'i32'
          },
          {
            name: 'protocolFeeOwedA',
            type: 'u64'
          },
          {
            name: 'protocolFeeOwedB',
            type: 'u64'
          },
          {
            name: 'tokenMintA',
            type: 'publicKey'
          },
          {
            name: 'tokenVaultA',
            type: 'publicKey'
          },
          {
            name: 'feeGrowthGlobalA',
            type: 'u128'
          },
          {
            name: 'tokenMintB',
            type: 'publicKey'
          },
          {
            name: 'tokenVaultB',
            type: 'publicKey'
          },
          {
            name: 'feeGrowthGlobalB',
            type: 'u128'
          },
          {
            name: 'rewardLastUpdatedTimestamp',
            type: 'u64'
          },
          {
            name: 'rewardInfos',
            type: {
              array: [
                {
                  defined: 'WhirlpoolRewardInfo'
                },
                3
              ]
            }
          }
        ]
      }
    }
  ],
  types: [
    {
      name: 'WhirlpoolRewardInfo',
      docs: [
        'Stores the state relevant for tracking liquidity mining rewards at the `Whirlpool` level.',
        'These values are used in conjunction with `PositionRewardInfo`, `Tick.reward_growths_outside`,',
        'and `Whirlpool.reward_last_updated_timestamp` to determine how many rewards are earned by open',
        'positions.'
      ],
      type: {
        kind: 'struct',
        fields: [
          {
            name: 'mint',
            docs: [
              'Reward token mint.'
            ],
            type: 'publicKey'
          },
          {
            name: 'vault',
            docs: [
              'Reward vault token account.'
            ],
            type: 'publicKey'
          },
          {
            name: 'authority',
            docs: [
              'Authority account that has permission to initialize the reward and set emissions.'
            ],
            type: 'publicKey'
          },
          {
            name: 'emissionsPerSecondX64',
            docs: [
              'Q64.64 number that indicates how many tokens per second are earned per unit of liquidity.'
            ],
            type: 'u128'
          },
          {
            name: 'growthGlobalX64',
            docs: [
              'Q64.64 number that tracks the total tokens earned per unit of liquidity since the reward',
              'emissions were turned on.'
            ],
            type: 'u128'
          }
        ]
      }
    }
  ],
  errors: []
}
