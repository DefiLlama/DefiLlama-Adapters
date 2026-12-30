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
  findAccumulatorStorage,
}
