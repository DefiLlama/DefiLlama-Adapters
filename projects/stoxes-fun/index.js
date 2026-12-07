// Stoxes.fun bonding-curve launchpad on BNB Chain (https://stoxes.fun)
// Factory/Portal pairs from stoxesfun/stoxes-fun @ a1d224519849fd2961874b76412bf92f0d6d6683
// (deployments/bsc-mainnet.json and deployments/bsc-mainnet-previous.json).
const { sumTokens2 } = require('../helper/unwrapLPs')
const { staking } = require('../helper/staking')

// STX, the Stoxes.fun token, is the quote token on some launches
const STX = '0x95c7bd108fd67ae14705577ead2361c3abfb9999'

const deployments = [
  // 2026-10-07 StoxesBnbFactory / StoxesBnbPortal
  { factory: '0xdfb1afc6dabcbc23e5a3fd09c8a0137112f58f96', portal: '0xbe446b5baaaa003121b1196b01a1476a1ccaacc0' },
  // 2026-11-12 StoxesBnbFactory / StoxesBnbAuditedPortal
  { factory: '0x9b8b27cbfde73289f1e65065df4712e91241588f', portal: '0x5515ec89047e91ed6f639f23fddf784293cdfcb5' },
  // 2026-11-28 StoxesBnbFactory / StoxesBnbAuditedIntegratorPortal
  { factory: '0x4380cc4125e4172b98884c0fc0623116a6575c8d', portal: '0x7e22b0f25712ca3a7993bf137aa9b506ff40410b' },
]
// (kind, quoteToken, graduated, finalized, sold, quoteReserve). BNB-quoted tokens report WBNB as quote.
const tokenStateAbi = 'function tokenState(address) view returns (uint8 kind, address quoteToken, bool graduated, bool finalized, uint256 sold, uint256 quoteReserve)'

// The factories expose allTokens(uint256) with no length getter, so read in batches until a call reverts
async function getAllTokens(api, factory) {
  const tokens = []
  const BATCH = 50
  for (let i = 0; ; i += BATCH) {
    const res = await api.multiCall({ target: factory, abi: 'function allTokens(uint256) view returns (address)', calls: Array.from({ length: BATCH }, (_, j) => i + j), permitFailure: true })
    const found = res.filter(Boolean)
    tokens.push(...found)
    if (found.length < BATCH) break
  }
  return tokens
}

async function tvl(api) {
  const tokensAndOwners = []
  for (const { factory, portal } of deployments) {
    const tokens = await getAllTokens(api, factory)
    if (!tokens.length) continue
    const states = await api.multiCall({ target: portal, abi: tokenStateAbi, calls: tokens })
    // tokenState is only used to discover the quote tokens; the Portal's balance of each is what is counted
    states.forEach((s) => tokensAndOwners.push([s.quoteToken, portal]))
  }
  return sumTokens2({ api, tokensAndOwners, blacklistedTokens: [STX] })
}

module.exports = {
  methodology: 'Counts the quote tokens (BNB and Binance tokenized stocks such as BNCB, NVDAB, SPCXB) held by the Stoxes.fun Portals for the 2026-10-07, 2026-11-12 and 2026-11-28 releases. Quote tokens are discovered from Portal.tokenState for every token those factories have launched. Graduated PancakeSwap liquidity, including positions held by the V3 lockers, and launched-token inventory are excluded. The BNB router, lens, graduator, tax processor and per-token vault reserves are not counted. Reserves of STX-quoted launches are counted under staking.',
  start: '2026-10-20',
  bsc: { tvl, staking: staking(deployments.map((d) => d.portal), STX) },
}
