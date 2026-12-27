const sdk = require('@defillama/sdk')
const ADDRESSES = require('../helper/coreAssets.json')
const { getLogs2 } = require('../helper/cache/getLogs')
const { nullAddress } = require('../helper/tokenMapping')

const { rpc: sdkRpc } = sdk.chains

const FACTORY = '0xc5DF918b40BeAad05bd84F88FD39550AedEB4c71'
const XEF = ADDRESSES.xp.XEF

const LaunchCreated = 'event LaunchCreated(address indexed launch, address indexed creator, bytes params, uint256 time)'
const BATCH_SIZE = 100

const balanceOfData = (owner) => '0x70a08231' + owner.slice(2).toLowerCase().padStart(64, '0')

// Xphere has no Multicall3, so the sdk reads one eth_getBalance and one balanceOf per sale, hundreds of requests
// against the chain's only public RPC, which answered some of them with 429 and failed the run. Both balances of
// every sale go out as JSON-RPC batches instead: a handful of requests in total.
async function tvl(api) {
  const logs = await getLogs2({ api, target: FACTORY, fromBlock: 48581493, eventAbi: LaunchCreated })
  const launches = logs.map((i) => i.launch)
  const blockTag = api.block ? '0x' + Number(api.block).toString(16) : 'latest'
  const endpoints = sdk.getProvider(api.chain).rpcs.map((i) => i.url)

  let pending = [
    ...launches.map((launch) => ({ token: nullAddress, method: 'eth_getBalance', params: [launch, blockTag] })),
    ...launches.map((launch) => ({ token: XEF, method: 'eth_call', params: [{ to: XEF, data: balanceOfData(launch) }, blockTag] })),
  ]

  // a read the node did not answer is asked for once more; a balance still missing after that fails the run, leaving
  // it out would report a TVL that is too low
  for (let attempt = 0; attempt < 2 && pending.length; attempt++) {
    const results = await sdkRpc.jsonRpcBatch(pending, { chain: api.chain, endpoints, permitFailure: true, chunkSize: BATCH_SIZE })
    const missed = []
    pending.forEach((call, i) => {
      const result = results[i]
      if (typeof result !== 'string' || !/^0x[0-9a-fA-F]+$/.test(result)) return missed.push(call)
      api.add(call.token, BigInt(result).toString())
    })
    pending = missed
  }
  if (pending.length) throw new Error(`phos-launchpad: ${pending.length} balance reads got no answer from the Xphere RPC`)
}

module.exports = {
  methodology:
    'Sums the native XP and the XEF held by every sale contract the Phos launchpad factory has created on Xphere: contributions to sales that are still selling, unclaimed refunds owed by failed ones, and the platform fee a graduated sale holds until an admin withdraws it. A sale raises in one of the two. A graduated sale keeps none of its liquidity, that sits in the pool the Phos Swap adapter reads.',
  start: '2026-09-14',
  xp: { tvl },
}
