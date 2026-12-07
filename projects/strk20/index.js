const { multiCall, getLogs, getBlockNumber, parseAddress } = require('../helper/chain/starknet')
const { getSelectorFromName } = require('../helper/utils/starknet')
const { getCache, setCache } = require('../helper/cache')

// STRK20 shielded pool. A single contract holds every token: users deposit any ERC-20 and get private notes back,
// and pool-side DeFi calls credit their outputs as open notes. There is no token registry, so the held tokens are
// read from the pool's Deposit and OpenNoteDeposited events (token is the second key in both).
const POOL = '0x040337b1af3c663e86e333bab5a4b28da8d4652a15a69beee2b677776ffe812a'
// pool deploy block (2026-04-20 10:08:48 UTC); first event is a 100 STRK deposit at block 9023083
const FROM_BLOCK = 8978970
const KEYS = [[getSelectorFromName('Deposit'), getSelectorFromName('OpenNoteDeposited')]]

// SLAY: at block 19120279 (2026-12-07 07:03 UTC) the pool held 20.68M SLAY while the Ekubo core held 6.92M SLAY
// across every SLAY pool, and the other side of those pools was about 1.62M STRK (~$97k). The pool's SLAY could not
// be sold for anything near its ~$261k mark, so it is left out.
const BLACKLIST = new Set([
  '0x02ab526354a39e7f5d272f327fa94e757df3688188d4a92c6dc3623ab79894e2', // SLAY
])

// balance_of is exposed by every token seen so far (93 tokens, 28 of them have no balanceOf)
const balanceOfAbi = {
  name: 'balance_of', type: 'function', stateMutability: 'view', customInput: 'address',
  inputs: [{ name: 'account', type: 'felt' }],
  outputs: [{ name: 'balance', type: 'Uint256' }],
}

// Only the token set is cached, not the raw events: caching ~25k events made every run spend most of its time
// rewriting the cache. A rescan overlap is harmless since tokens are a set.
async function getPoolTokens() {
  const cache = await getCache('strk20', 'starknet')
  const known = cache.fromBlock === FROM_BLOCK && Array.isArray(cache.tokens)
  const fromBlock = known ? cache.toBlock + 1 : FROM_BLOCK
  const toBlock = await getBlockNumber()
  const tokens = new Set(known ? cache.tokens : [])
  if (fromBlock <= toBlock) {
    const logs = await getLogs({ target: POOL, fromBlock, keys: KEYS, skipCache: true })
    logs.forEach(({ keys }) => tokens.add(parseAddress(keys[2])))
    await setCache('strk20', 'starknet', { fromBlock: FROM_BLOCK, toBlock, tokens: [...tokens] })
  }
  return [...tokens]
}

async function tvl(api) {
  const tokens = (await getPoolTokens()).filter(t => !BLACKLIST.has(t))
  const balances = await multiCall({ abi: balanceOfAbi, calls: tokens.map(target => ({ target, params: POOL })) })
  tokens.forEach((token, i) => api.add(token, +balances[i]))
  return api.getBalances()
}

module.exports = {
  methodology: 'Tokens held by the STRK20 shielded pool contract on Starknet. The token list is every token that entered the pool through a Deposit or OpenNoteDeposited event. SLAY is excluded because the pool holds about three times the SLAY in all of its DEX pools.',
  start: '2026-04-20',
  starknet: { tvl },
}
