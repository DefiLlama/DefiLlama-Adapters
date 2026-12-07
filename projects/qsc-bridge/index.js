// QSC Bridge: custodial bridge that locks native QSC on QSC mainnet (chain 7217) and mints wQSC on Base.
// TVL = QSC held at the bridge lock address on the QSC chain (this backs every wQSC on Base).
// Base contracts: bridge 0xec7390baB205dFC35d06244d33B02167949F835A, wQSC 0x887a50B44938365C64A03291736d0b128C3130ED (live since 2026-12-07 UTC).
const { post } = require('../helper/http')
const { getEnv } = require('../helper/env')

const RPC = () => getEnv('QSC_RPC') || 'https://quantum-solution-coin-explorer.webmaster-bc8.workers.dev/rpc/mainnet'
const LOCK = 'Q41f168B6215877468B48586F49779C88739A79dEdf9a8FCa5E4ED20c499058eAfB9d5F3aB4f668312db40Cd21eF5169CF471aCe4f67df98F981C375029c5Af39'

async function tvl(api) {
  const { result, error } = await post(RPC(), { jsonrpc: '2.0', id: 1, method: 'qrl_getBalance', params: [LOCK, 'latest'] })
  if (error) throw new Error(error.message)
  api.addCGToken('quantum-solution-coin', Number(BigInt(result)) / 1e18)
}

module.exports = {
  timetravel: false,
  methodology: 'Native QSC held at the bridge lock address on the QSC chain. Each wQSC on Base is minted only against QSC sent to this address and finalized on the QSC chain.',
  qsc: { tvl },
}
