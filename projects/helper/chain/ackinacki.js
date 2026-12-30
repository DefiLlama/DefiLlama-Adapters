const { get, post } = require('../http')
const { decodeFields, parseBoc } = require('./venom')

const ACCOUNT_API = 'https://mainnet.ackinacki.org/v2/account'
const GRAPHQL_API = 'https://mainnet.ackinacki.org/graphql'
const DAPP_ID = '0'.repeat(63) + '1'
const ACCOUNT_ID = '35'.repeat(32)

const ACCUMULATOR_FIELDS = [
  { init: true, name: '_pubkey', type: 'uint256' },
  { init: false, name: '_timestamp', type: 'uint64' },
  { init: false, name: '_constructorFlag', type: 'bool' },
  { init: false, name: '_ownerPubkey', type: 'uint256' },
  { init: false, name: '_sellOrderCode', type: 'cell' },
  { init: false, name: '_nextId1', type: 'uint64' },
  { init: false, name: '_available1', type: 'uint64' },
  { init: false, name: '_soldPrefix1', type: 'uint64' },
  { init: false, name: '_owedCount1', type: 'uint64' },
  { init: false, name: '_nextId10', type: 'uint64' },
  { init: false, name: '_available10', type: 'uint64' },
  { init: false, name: '_soldPrefix10', type: 'uint64' },
  { init: false, name: '_owedCount10', type: 'uint64' },
  { init: false, name: '_nextId100', type: 'uint64' },
  { init: false, name: '_available100', type: 'uint64' },
  { init: false, name: '_soldPrefix100', type: 'uint64' },
  { init: false, name: '_owedCount100', type: 'uint64' },
  { init: false, name: '_nextId1000', type: 'uint64' },
  { init: false, name: '_available1000', type: 'uint64' },
  { init: false, name: '_soldPrefix1000', type: 'uint64' },
  { init: false, name: '_owedCount1000', type: 'uint64' },
  { init: false, name: '_sellerShellPool', type: 'uint128' },
  { init: false, name: '_usdcBalance', type: 'uint128' },
  { init: false, name: '_nacklBurned', type: 'uint128' },
  { init: false, name: '_unixstart', type: 'uint32' },
]

const DENOMINATIONS = [1n, 10n, 100n, 1000n]
const USDC_DECIMALS = 6n
// Matches ShellAccumulatorRootUSDC.sol::_nacklSupply and _expNegFP18.
// Source: https://github.com/ackinacki/ackinacki/blob/main/contracts/accumulator/ShellAccumulatorRootUSDC.sol
// Values are in nanoNACKL and fixed-point 1e18 units, respectively.
const NACKL_T = 10_400_000_000_000_000_000n
const NACKL_T_KM = 10_400_104_000_000_000_000n
const NACKL_U_M_FP18 = 5_756_467_732n
const FP18 = 1_000_000_000_000_000_000n
const INV_E_FP18 = 367_879_441_171_442_322n

function isAccumulatorStorage(state) {
  if (!state || state._constructorFlag !== true || !state._unixstart) return false
  if (state._unixstart < 1_000_000_000n) return false
  if (state._timestamp < state._unixstart * 1000n) return false
  if ([state._sellerShellPool, state._usdcBalance, state._nacklBurned].some((value) => typeof value !== 'bigint')) return false

  return DENOMINATIONS.every((denom) => {
    const suffix = denom.toString()
    const nextId = state[`_nextId${suffix}`]
    const available = state[`_available${suffix}`]
    const soldPrefix = state[`_soldPrefix${suffix}`]
    const owedCount = state[`_owedCount${suffix}`]
    if ([nextId, available, soldPrefix, owedCount].some((value) => typeof value !== 'bigint')) return false
    if (soldPrefix > nextId - 1n || available > nextId - 1n - soldPrefix) return false
    return owedCount <= soldPrefix
  })
}

function findAccumulatorStorage(root) {
  const queue = [root]
  const seen = new Set()

  while (queue.length) {
    const cell = queue.shift()
    if (seen.has(cell)) continue
    seen.add(cell)

    try {
      const state = decodeFields(cell, ACCUMULATOR_FIELDS, '_unixstart')
      if (isAccumulatorStorage(state)) return state
    } catch (e) {
      // Other cells in the account BOC contain code and library data.
    }

    cell.refs.forEach((ref) => queue.push(ref))
  }

  throw new Error('Acki Nacki Accumulator storage was not found in account BOC')
}

async function getAccountResponse() {
  const query = new URLSearchParams({ account_id: ACCOUNT_ID, dapp_id: DAPP_ID })
  try {
    const response = await get(`${ACCOUNT_API}?${query}`)
    if (response?.boc && response?.state_timestamp) return response
  } catch (error) {
    // Fall back to GraphQL below.
  }

  const response = await post(GRAPHQL_API, {
    query: `query($account_id: String!, $dapp_id: String!) {
      blockchain {
        finalizedTimestamp
        account(account_id: $account_id, dapp_id: $dapp_id) {
          info { boc }
        }
      }
    }`,
    variables: { account_id: ACCOUNT_ID, dapp_id: DAPP_ID },
  })
  const info = response?.data?.blockchain?.account?.info
  const finalizedTimestamp = response?.data?.blockchain?.finalizedTimestamp
  if (!info?.boc || !finalizedTimestamp) throw new Error('Acki Nacki account response has no BOC or timestamp')
  return { boc: info.boc, state_timestamp: Number(finalizedTimestamp) * 1000 }
}

async function getAccumulatorState() {
  const response = await getAccountResponse()
  if (!response?.boc) throw new Error('Acki Nacki account response has no BOC')

  const root = parseBoc(response.boc)
  const storage = findAccumulatorStorage(root)
  return { storage, stateTimestamp: response.state_timestamp }
}

function getOwedUsdcBase(storage) {
  return DENOMINATIONS.reduce((total, denom) => {
    const count = storage[`_owedCount${denom}`]
    return total + count * denom * 1_000_000n
  }, 0n)
}

function getRedeemableUsdc(storage) {
  const redeemable = getRedeemableUsdcBase(storage)
  if (redeemable < 0n) throw new Error('Acki Nacki Accumulator has negative redeemable USDC')
  return Number(redeemable) / Number(10n ** USDC_DECIMALS)
}

function getRedeemableUsdcBase(storage) {
  return storage._usdcBalance - getOwedUsdcBase(storage)
}

function expNegFp18(x) {
  if (x === 0n) return FP18
  if (x > 20n * FP18) return 0n

  const n = x / FP18
  const r = x % FP18
  let result = FP18
  let term = r

  result -= term
  term = term * r / FP18 / 2n
  result += term
  term = term * r / FP18 / 3n
  result -= term
  term = term * r / FP18 / 4n
  result += term
  term = term * r / FP18 / 5n
  result -= term
  term = term * r / FP18 / 6n
  result += term
  term = term * r / FP18 / 7n
  result -= term
  term = term * r / FP18 / 8n
  result += term
  term = term * r / FP18 / 9n
  result -= term
  term = term * r / FP18 / 10n
  result += term
  term = term * r / FP18 / 11n
  result -= term

  for (let i = 0n; i < n; i++) result = result * INV_E_FP18 / FP18
  return result
}

function getNacklSupply(storage, stateTimestamp) {
  const blockTimestamp = BigInt(stateTimestamp) / 1000n
  if (!storage._unixstart || blockTimestamp <= storage._unixstart) return 0n

  const elapsed = blockTimestamp - storage._unixstart
  const x = NACKL_U_M_FP18 * elapsed
  const oneMinusExp = FP18 - expNegFp18(x)
  const supply = NACKL_T_KM * oneMinusExp / FP18
  return supply > NACKL_T ? NACKL_T : supply
}

function getNacklInfo(storage, stateTimestamp) {
  return {
    supply: getNacklSupply(storage, stateTimestamp),
    burned: storage._nacklBurned,
    unixstart: storage._unixstart,
  }
}

function getNacklFloorPrice(storage, stateTimestamp) {
  const redeemable = getRedeemableUsdcBase(storage)
  if (redeemable < 0n) throw new Error('Acki Nacki Accumulator has negative redeemable USDC')
  const { supply, burned } = getNacklInfo(storage, stateTimestamp)
  const circulating = supply - burned
  if (circulating <= 0n) throw new Error('Acki Nacki Accumulator has no circulating NACKL')
  return Number(redeemable) * 1e9 / Number(circulating)
}

module.exports = {
  ACCOUNT_API,
  GRAPHQL_API,
  DAPP_ID,
  ACCOUNT_ID,
  ACCUMULATOR_FIELDS,
  getAccumulatorState,
  getAccountResponse,
  getOwedUsdcBase,
  getRedeemableUsdcBase,
  getRedeemableUsdc,
  getNacklSupply,
  getNacklInfo,
  getNacklFloorPrice,
  findAccumulatorStorage,
}
