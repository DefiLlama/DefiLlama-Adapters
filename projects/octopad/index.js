// Octopad: a meme token launchpad on Ink. Every launch is paired with ETH (held as WETH) or a tokenized stock (xStock),
// and trades on a bonding curve inside its pair contract until the curve fills and moves to a Uniswap v4 pool.
const PAD = '0x5ceE8FBd2613dCd57721f38D1352271340325723'

const abi = {
  stocks: 'function stocks() view returns ((address hook, address token, uint96 minRaise, uint96 maxRaise, uint128 priceUsd, uint128 claimAmount, string symbol, string name, bool active, bool mock)[])',
}

async function tvl(api) {
  const pairs = await api.call({ target: PAD, abi: abi.stocks })
  return api.sumTokens({ tokensAndOwners: pairs.map((p) => [p.token, p.hook]) })
}

module.exports = {
  methodology: 'TVL is the quote token (WETH or a tokenized stock) held by Octopad\'s pair contracts on Ink: the bonding curve reserves of every launch, plus trading fees and buyback reserves not yet paid out. When a curve fills, its liquidity moves to a Uniswap v4 pool and is no longer counted here.',
  start: '2026-12-18',
  ink: { tvl },
}
