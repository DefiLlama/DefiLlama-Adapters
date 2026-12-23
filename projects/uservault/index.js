const { getCreateAddress } = require('ethers')

// [factory, first block, retirement block (exclusive), first position nonce].
// Retired factories have no open positions at the cutoffs. The first v1.1
// position was created with nonce 2, verified against the Created events.
const factories = {
  elysium: [
    ['0x6a040d0dcbe560cd8a722311d129839cde1fd4c7', 27296406],
    ['0xf44be1eaa45e2926874c7db523f0663f6110f06f', 27206628, 27298054],
    ['0x3e069f26f51b25b89dd7dd9da3502db1002832bf', 26469898, 27296406],
    ['0xf852a7ba942c27e2ac925b263dd81e8d4a57ec91', 25361556, 27296406, 2],
  ],
  robinhood: [
    ['0x997e6bb56722bc9eabecd09d5e25385d166392ab', 141297798],
    ['0x4013394320bde4d7f8ff98098498d9cefa91d69c', 140220920, 141297798],
    ['0xf46528ab5238759149a6cb8cdbfca31ed38c7747', 138863809, 141297798, 2],
  ],
  bsc: [
    ['0x71c3d529fa625021f4334fae64308cba900ed2f6', 140105550],
    ['0x795b814c004c37576113202162a25a01f075ed66', 139853173, 140105550],
  ],
  base: [['0xf5376f412dfd2145fee673490edfaac2f77add22', 73202463]],
}

const snapshot = 'function snapshot() view returns ((address,address,uint24,int24,address), (int24,uint32,uint32,bool,uint8,uint32,uint32), (int24,int24,uint128)[], uint160, uint160, uint160, uint256, (uint256,uint256), (uint256,uint256), bool)'
const principalAt = 'function principalAt(uint160) view returns ((uint256,uint256))'

async function getPositions(api, [factory, start, end = Infinity, first = 1], block) {
  if (block < start || block >= end) return []
  // PyramidPosition._open creates one clone per position with CREATE.
  // The consecutive nonces give the full list without scanning old logs.
  // A cold ethers FallbackProvider probes every configured RPC before its first
  // nonce read. For a quorum of one, try the first SDK endpoint, then the pool.
  const provider = api.provider
  const primary = provider.quorum === 1 && provider.providerConfigs?.[0]?.provider
  let nonce
  if (primary) nonce = await primary.getTransactionCount(factory, block).catch(() => undefined)
  if (!Number.isSafeInteger(nonce) || nonce < first) nonce = await provider.getTransactionCount(factory, block)
  if (!Number.isSafeInteger(nonce) || nonce < first) throw new Error(`Invalid factory nonce for ${factory}`)
  return Array.from({ length: nonce - first }, (_, i) => getCreateAddress({ from: factory, nonce: i + first }))
}

async function tvl(api) {
  const block = await api.getBlock()
  const groups = await Promise.all(factories[api.chain].map(factory => getPositions(api, factory, block)))
  const positions = [...new Set(groups.flat())]
  if (!positions.length) return

  const closed = await api.multiCall({ abi: 'bool:closed', calls: positions })
  const active = positions.filter((_, i) => !closed[i])
  if (!active.length) return

  // The sixth snapshot field is the pool's current sqrtPriceX96 at this block.
  const snapshots = await api.multiCall({ abi: snapshot, calls: active })
  const states = snapshots.map(([key, , , , , sqrtPriceX96, , idle, fees]) => ({ key, sqrtPriceX96, idle, fees }))
  const principal = await api.multiCall({
    abi: principalAt,
    calls: states.map(({ sqrtPriceX96 }, i) => ({ target: active[i], params: [sqrtPriceX96] })),
  })

  states.forEach(({ key, idle, fees }, i) => {
    // principalAt covers the deployed legs only. Idle assets and settled fees are held separately.
    for (const side of [0, 1]) {
      const amount = BigInt(principal[i][side]) + BigInt(idle[side]) + BigInt(fees[side])
      if (amount) api.add(key[side], amount)
    }
  })
}

module.exports = {
  methodology: 'Counts underlying assets in open UserVault positions at the Uniswap v4 pool price, plus idle assets and fees settled to each position. Excludes protocol reserves and fees still pending in the pool. Deployed liquidity overlaps with Uniswap v4 TVL.',
  doublecounted: true,
  ...Object.fromEntries(Object.keys(factories).map(chain => [chain, { tvl }])),
}
