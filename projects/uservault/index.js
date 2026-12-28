const { getCreateAddress } = require('ethers')

// [factory, first block, retirement block (exclusive), first position nonce].
// Cutoffs are verified empty blocks. Positions can outlive a factory upgrade.
// v1.1 starts at nonce 2. In v1.4 and v1.5 nonce 1 deploys PyramidRecovery.
const factories = {
  elysium: [
    ['0x5013027058ea51c98c773305ebc179d1b5d3caad', 32785919, Infinity, 2],
    ['0x419046c453815d7cb72942750690005efe1113cb', 32396227, 32814058, 2],
    ['0x6a040d0dcbe560cd8a722311d129839cde1fd4c7', 27296406, 32814058],
    ['0xf44be1eaa45e2926874c7db523f0663f6110f06f', 27206628, 27298054],
    ['0x3e069f26f51b25b89dd7dd9da3502db1002832bf', 26469898, 27296406],
    ['0xf852a7ba942c27e2ac925b263dd81e8d4a57ec91', 25361556, 27296406, 2],
  ],
  robinhood: [
    ['0xf85905481e5ad694a769d8a6196511b4498c2d85', 148362131, Infinity, 2],
    ['0x1ce9b3a6b79c313c0baa4a7315dec122bbe4ec17', 147713348, 148505510, 2],
    ['0x997e6bb56722bc9eabecd09d5e25385d166392ab', 141297798, 148505510],
    ['0x4013394320bde4d7f8ff98098498d9cefa91d69c', 140220920, 141297798],
    ['0xf46528ab5238759149a6cb8cdbfca31ed38c7747', 138863809, 141297798, 2],
  ],
  bsc: [
    ['0x7b4c8d8878ac173fb992508438a2efe459ba7498', 141978584, Infinity, 2],
    ['0xd50d89742e618affb77687cb09a4bfff6e3b3beb', 141645954, 142024263, 2],
    ['0x71c3d529fa625021f4334fae64308cba900ed2f6', 140105550, 142024263],
    ['0x795b814c004c37576113202162a25a01f075ed66', 139853173, 140105550],
  ],
  base: [
    ['0x024a99eb6d0ed6284fed0eddd5c9f7bbf00ebf59', 76384081, Infinity, 2],
    ['0x32a14845de75a4f63d82e63babd009a36ee15151', 75878458, 76443325, 2],
    ['0xf5376f412dfd2145fee673490edfaac2f77add22', 73202463, 76443325],
  ],
  ethereum: [
    ['0x007fdec95f765138eb726ab72db7d7193fd1ef07', 26729739, Infinity, 2],
    ['0x0934863d7caa170525a4fb09e1b923a2094e9116', 26722439, 26730324, 2],
    ['0x8a7f2a7da240a0033ec4f1a4eabc8415f89b6e13', 26695076, 26730324],
  ],
}

const snapshot = 'function snapshot() view returns ((address,address,uint24,int24,address), (int24,uint32,uint32,bool,uint8,uint32,uint32), (int24,int24,uint128)[], uint160, uint160, uint160, uint256, (uint256,uint256), (uint256,uint256), bool)'
const principalAt = 'function principalAt(uint160) view returns ((uint256,uint256))'

async function getPositions(api, [factory, start, end = Infinity, first = 1], block) {
  if (block < start || block >= end) return []
  // PyramidPosition._open creates one clone per position with CREATE.
  // The consecutive nonces give the full list without scanning old logs.
  const nonce = await api.provider.getTransactionCount(factory, block)
  if (!Number.isSafeInteger(nonce) || nonce < first) throw new Error(`Invalid factory nonce for ${factory}`)
  return Array.from({ length: nonce - first }, (_, i) => getCreateAddress({ from: factory, nonce: i + first }))
}

async function tvl(api) {
  const block = await api.getBlock()
  const positions = []
  for (const factory of factories[api.chain]) {
    positions.push(...await getPositions(api, factory, block))
  }
  const uniquePositions = [...new Set(positions)]
  if (!uniquePositions.length) return

  const closed = await api.multiCall({ abi: 'bool:closed', calls: uniquePositions })
  const active = uniquePositions.filter((_, i) => !closed[i])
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
