// QSC Swap: Uniswap-v2-style AMM on Quantum Solution Coin mainnet (chain id 7217).
// QSC is not EVM-RPC compatible: methods are qrl_*, addresses are 64 bytes ("Q" + 128 hex) and the
// QRVM ABI uses 64-byte words. So this adapter talks JSON-RPC directly instead of using api.call.
const { post } = require('../helper/http')
const { getEnv } = require('../helper/env')

const RPC = () => getEnv('QSC_RPC') || 'https://quantum-solution-coin-explorer.webmaster-bc8.workers.dev/rpc/mainnet'
const FACTORY = 'Q47419e0D43E5e5A65B9E1AAD8d4836D733d7AA87bE5394f2f3F23bc5e979A06A1c905E23246dAbee9eaCD36E4114Dfa81Ef3B6c3B627AA3e7adAc54214715CB4'
const WQSC = 'Q9f34CEd77a222601F980E22eb259210775817ac66b6A2427af26659593B7db54E5e9eCb7d2dcde14Bd56E652B9CEc8E2bFE4213F05A7bBA4C5764d81A2d23246'
const SEL = { allPairsLength: '574f2ba3', allPairs: '670f09f8', token0: '0dfe1681', token1: 'd21220a7', balanceOf: '70a08231' }
const WORD = 128 // hex chars per 64-byte QRVM ABI word. NOTE: Hyperion's uint is uint512, so allPairs is allPairs(uint512), not (uint256)

const word = (n) => BigInt(n).toString(16).padStart(WORD, '0')
const addrWord = (q) => q.slice(1).toLowerCase().padStart(WORD, '0')
const toAddr = (hex) => 'Q' + hex.slice(-128)

async function qcall(to, data) {
  const { result, error } = await post(RPC(), { jsonrpc: '2.0', id: 1, method: 'qrl_call', params: [{ to, data: '0x' + data }, 'latest'] })
  if (error) throw new Error(error.message)
  return result.slice(2)
}

async function tvl(api) {
  const n = Number(BigInt('0x' + (await qcall(FACTORY, SEL.allPairsLength))))
  let wqscInPools = 0n
  for (let i = 0; i < n; i++) {
    const pair = toAddr(await qcall(FACTORY, SEL.allPairs + word(i)))
    const [t0, t1] = [toAddr(await qcall(pair, SEL.token0)), toAddr(await qcall(pair, SEL.token1))]
    if (t0.toLowerCase() !== WQSC.toLowerCase() && t1.toLowerCase() !== WQSC.toLowerCase()) continue
    wqscInPools += BigInt('0x' + (await qcall(WQSC, SEL.balanceOf + addrWord(pair))))
  }
  // Only the QSC side is priced (via the QSC CoinGecko id once it exists); pilot tokens with no price are left out.
  api.addCGToken('quantum-solution-coin', Number(wqscInPools) / 1e18)
}

module.exports = {
  timetravel: false, // the public RPC serves latest state only
  methodology: 'Counts native QSC (held as WQSC) in every QSC Swap pair created by the factory. The other side of each pair is not counted until it has a market price. Read on chain over the public JSON-RPC.',
  qsc: { tvl },
}
