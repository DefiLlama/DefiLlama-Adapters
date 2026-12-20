const { fetchLocal, mkMeta } = require('../helper/pact')

// TokenGo (tokengo.kadena.ws): no-code token launcher on Kadena. Creators can lock their
// Mercatus (kaddex.exchange) liquidity in the TokenGo locker; each lock keeps its LP tokens
// in its own c: vault account that only the locker contract controls.
// TVL = the KDA side of the Mercatus pools, in proportion to the LP tokens held by active
// (not withdrawn) lock vaults. The other side of each pool is the launched token, which has
// no price feed, so it is not counted.
const API = 'https://api.chainweb-community.org/chainweb/0.0/mainnet01'
const CHAIN_ID = '2'
const LOCKER = 'n_f60324bfd1bfa96d6e82e8357a077a2bc67d59e8.tokengo-locker'
const GAS_PRICE = 0.00000001

const toNumber = (value) => {
  const parsed = Number(value !== null && typeof value === 'object' ? (value.decimal ?? value.int) : value)
  if (!Number.isFinite(parsed) || parsed < 0) throw new Error(`tokengo: bad value ${JSON.stringify(value)}`)
  return parsed
}

const PACT = `
(fold (+) 0.0
  (map (lambda (id)
    (let* ((l (read ${LOCKER}.locks id))
           (pair (at "pair" l)))
      (if (at "withdrawn" l) 0.0
        (let ((lp (try 0.0 (kaddex.tokens.get-balance pair (at "vault" l))))
              (supply (kaddex.tokens.total-supply pair))
              (kda (try 0.0 (coin.get-balance (at "account" (kaddex.exchange.get-pair-by-key pair))))))
          (if (> supply 0.0) (* kda (/ lp supply)) 0.0)))))
    (keys ${LOCKER}.locks)))`

async function tvl(api) {
  const data = await fetchLocal({
    pactCode: PACT,
    meta: mkMeta('', CHAIN_ID, GAS_PRICE, 150000, Math.round(Date.now() / 1000) - 10, 600),
  }, `${API}/chain/${CHAIN_ID}/pact`)
  if (data?.result?.status !== 'success')
    throw new Error(`tokengo: failed: ${JSON.stringify(data?.result?.error ?? data).slice(0, 200)}`)
  api.addCGToken('kadena', toNumber(data.result.data))
}

module.exports = {
  timetravel: false,
  doublecounted: true,
  methodology: 'KDA in the Mercatus pools that is locked through the TokenGo locker: for each active lock, the pool KDA reserve times the share of LP tokens held by the lock vault. The launched tokens on the other side of each pool have no price feed and are not counted. Also counted in Mercatus TVL, so marked as double counted.',
  kadena: { tvl },
}
