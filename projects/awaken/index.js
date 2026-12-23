const { call, decode, bytesField } = require("../helper/chain/aelf");

// Awaken swap contracts on the aelf dApp chain (tDVV), one per fee tier (from the app's mainnet config).
// Reserves are read from the contracts: Awaken's indexer and api, which this used to query, have answered 503 since 2026-11-18.
const SWAP_CONTRACTS = [
  '83ju3fGGnvQzCmtjApUTwvBpuLQLQvt5biNMv4FXCvWKdZgJf', // 0.05%
  'JvDB3rguLJtpFsovre8udJeXJLhsV1EPScGz2u1FFneahjBQm', // 0.3%
  'hyiwdsbDnyoG1uZiw2JabQ4tLiWT6yAuDfNBFbHhCZwAqU1os', // 1%
  '2q7NLAr6eqF4CTsnNeXnBZ9k4XcmiUeM61CLWYaym6WsUmbg1k', // 3%
  'UYdd84gLMsVdHrgkr3ogqe1ukhKwen8oj32Ks4J1dg6KH9PYC', // 5%
]

// tokens with a market price: symbol -> [coingecko id, decimals on tDVV]
const PRICED = {
  ELF: ['aelf', 8],
  USDT: ['tether', 6],
  USDC: ['usd-coin', 6],
  ETH: ['ethereum', 8],
  BNB: ['binancecoin', 8],
  DAI: ['dai', 8],
}

async function tvl(api) {
  for (const target of SWAP_CONTRACTS) {
    // GetPairs() -> StringList { repeated string value = 1 }
    const pairs = decode(await call({ chain: 'tDVV', target, method: 'GetPairs' })).filter(i => i.field === 1).map(i => i.value)
    if (!pairs.length) continue
    // GetReserves(GetReservesInput { repeated string symbol_pair = 1 }) -> GetReservesOutput { repeated ReservePairResult results = 1 }
    // ReservePairResult { symbol_pair = 1, symbol_a = 2, symbol_b = 3, reserve_a = 4, reserve_b = 5 }
    const out = await call({ chain: 'tDVV', target, method: 'GetReserves', params: Buffer.concat(pairs.map(pair => bytesField(1, pair))) })
    for (const result of decode(out).filter(i => i.field === 1)) {
      const fields = decode(result.value)
      const read = (n) => fields.find(i => i.field === n)?.value
      const sides = [[read(2)?.toString(), read(4) ?? 0n], [read(3)?.toString(), read(5) ?? 0n]]
      const priced = sides.filter(([symbol]) => PRICED[symbol])
      // a pool with one priced token counts that side twice, the other token has no market price
      const multiplier = priced.length === 2 ? 1 : 2
      priced.forEach(([symbol, reserve]) => {
        const [geckoId, decimals] = PRICED[symbol]
        api.addCGToken(geckoId, Number(reserve) / 10 ** decimals * multiplier)
      })
    }
  }
}

module.exports = {
  misrepresentedTokens: true,
  timetravel: false,
  methodology: 'Token reserves of every Awaken pool, read from the swap contracts on the aelf dApp chain. A pool pairing a priced token (ELF, USDT, USDC, ETH, BNB, DAI) with an unpriced one counts the priced side twice.',
  start: '2024-02-01',
  aelf: { tvl },
};
