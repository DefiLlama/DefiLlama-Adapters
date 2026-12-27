const ADDRESSES = require('../helper/coreAssets.json');
const { getLogs2 } = require('../helper/cache/getLogs');
const { getLowValueCache } = require('../helper/cache/lowValue');
const { sumTokens2 } = require('../helper/unwrapLPs');
const { sliceIntoChunks } = require('../helper/utils');

// https://developer.pancakeswap.finance/contracts/infinity/resources/addresses
const config = {
  bsc: { vault: '0x238a358808379702088667322f80ac48bad5e6c4', clPoolManager: '0xa0ffb9c1ce1fe56963b0321b32e7a0302114058b', fromBlock: 47214308 },
  base: { vault: '0x238a358808379702088667322f80ac48bad5e6c4', clPoolManager: '0xa0ffb9c1ce1fe56963b0321b32e7a0302114058b', fromBlock: 30544106 },
  robinhood: { vault: '0x4f922d5b15e6691e0469663e4f5c4177f23c5faf', clPoolManager: '0xee04c68742e6bf434be8039580d2e89bbe55bc6f', fromBlock: 56743018 },
  arc: { vault: '0x238a358808379702088667322f80aC48bAd5e6c4', clPoolManager: '0xa0FfB9c1CE1Fe56963B0321B32E7A0302114058b', fromBlock: 21197799 },
}

const blacklistTokens = [
  '0x5E0a1d876557CF43c66C08c8A247bC4954eCa8bd',
  '0xb4357054c3dA8D46eD642383F03139aC7f090343', // PORT3 - hack
  '0x8d010bf9c26881788b4e6bf5fd1bdc358c8f90b8', // DOT - hack (bsc & base)
];

const FRESH_TOKENS = 500
const TOKENS_PER_GROUP = 2000

Object.keys(config).forEach(chain => {
  const { vault, clPoolManager, fromBlock } = config[chain]
  module.exports[chain] = {
    tvl: async (api) => {

      const fiveHoursAgo = Math.floor(Date.now() / 1000) - 5 * 3600
      if (api.timestamp > fiveHoursAgo) {
        api.block = undefined
      }

      const logs = await getLogs2({
        api,
        target: clPoolManager,
        fromBlock,
        eventAbi: 'event Initialize(bytes32 indexed id, address indexed currency0, address indexed currency1, address hooks, uint24 fee, bytes32 parameters, uint160 sqrtPriceX96, int24 tick)',
      })

      const tokenSet = new Set()

      logs.forEach(log => {
        tokenSet.add(String(log.currency0).toLowerCase())
        tokenSet.add(String(log.currency1).toLowerCase())
      })

      for (const t of blacklistTokens)
        tokenSet.delete(t.toLowerCase())

      const hasNative = tokenSet.delete(ADDRESSES.null)
      if (hasNative) await sumTokens2({ api, tokens: [ADDRESSES.null], owner: vault, permitFailure: true })

      // Tens of thousands of launch/meme tokens appear in Initialize events while most hold 0 or <$100 in the vault:
      // cache low-value / unpriced tokens for a week and always read the newest FRESH_TOKENS live.
      const tokens = Array.from(tokenSet)
      const lowValue = await getLowValueCache({
        api,
        project: 'pancakeswap-infinity',
        key: `${chain}-vault-tokens`,
        ignoreUnpriced: true,
        checkpointEvery: TOKENS_PER_GROUP * 2,
      })
      const firstFresh = Math.max(0, tokens.length - FRESH_TOKENS)
      const freshSet = new Set(tokens.slice(firstFresh))
      const pending = lowValue.filter(tokens.slice(0, firstFresh)).concat(tokens.slice(firstFresh))

      for (const group of sliceIntoChunks(pending, TOKENS_PER_GROUP)) {
        const balances = await api.multiCall({
          abi: 'erc20:balanceOf',
          calls: group.map(token => ({ target: token, params: vault })),
          permitFailure: true,
        })
        const results = []
        const freshResults = []
        group.forEach((token, i) => {
          if (balances[i] == null) return
          const held = { [token]: balances[i] }
          if (freshSet.has(token)) freshResults.push([token, held])
          else results.push([token, held])
        })
        lowValue.count(freshResults)
        await lowValue.record(results)
      }
      await lowValue.save()
    }
  }
})