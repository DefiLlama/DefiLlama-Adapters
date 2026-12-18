const ADDRESSES = require('../helper/coreAssets.json')
const sdk = require('@defillama/sdk')
const { sumTokens, getAccountInfo, getAssetInfoWithoutReserve } = require('../helper/chain/algorand')

const algorand = sdk.chains.algorand
const ALGO = ADDRESSES.algorand.ALGO

// Qwoop is open source: https://github.com/qwoopfun/qwoop (contracts/smart_contracts, deployments in contracts/deploy/deployments)
// QwoopFactory (qwoop-factory/1.1): one immutable app that runs every bonding curve (mainnet.json)
const FACTORY_APP_IDS = [3802288143]
// QwoopOrders v2: limit orders on Tinyman v2 pools, holds the ALGO / tokens of open orders (orders-v2-mainnet.json)
const ORDERS_APP_ID = 3816385589
// QwoopLocker v2: time locks on any ASA, including LP tokens (locker-v2-mainnet.json)
const LOCKER_APP_ID = 3816383772

// $QWOOP, the protocol's own token, and the LP token of its Tinyman v2 QWOOP/ALGO pool
const QWOOP = '3802719869'
const QWOOP_ALGO_LP = '3802723409'

// A curve's state, box 'c' + uint64 launch id, ARC-4 encoded CurveData (171 bytes)
// https://github.com/qwoopfun/qwoop/blob/main/contracts/smart_contracts/qwoop_factory/contract.algo.ts
const CURVE_BOX_SIZE = 171
const CURVE = {
  settled: 48, // bool
  realAlgo: 49, // ALGO paid into the curve by buyers (excludes fees and the liquidity fund)
  windowDeposits: 89, // ALGO deposited during the launch window, before it settles
  windowRefund: 105, // overshoot refunded when the window settles, owed to depositors
  windowClaimed: 113, // deposits already claimed
  windowRefundPaid: 121,
  graduated: 170, // bool: the liquidity has moved to the Tinyman v2 pool
}

const curveBoxName = (launchId) => {
  const name = Buffer.alloc(9)
  name.write('c')
  name.writeBigUInt64BE(BigInt(launchId), 1)
  return name
}

// ALGO the bonding curves hold for their buyers: the curve reserve of every token that has not graduated,
// plus window deposits not settled yet and window refunds not paid yet (graduated or not). Accrued fees are not counted.
async function curvesTvl(api) {
  for (const appId of FACTORY_APP_IDS) {
    const { n: launches } = await algorand.getAppGlobalState({ appId })
    const ids = Array.from({ length: Number(launches) }, (_, i) => i)
    const boxes = await Promise.all(ids.map((id) => algorand.getApplicationBox({ appId, name: curveBoxName(id) })))
    for (const box of boxes) {
      const v = Buffer.from(box.value, 'base64')
      if (v.length !== CURVE_BOX_SIZE) throw new Error(`qwoop: unexpected curve box size ${v.length}`)
      const u64 = (offset) => v.readBigUInt64BE(offset)
      // window refunds still owed stay in the factory after graduation too; once every deposit is claimed,
      // the rounding dust left over is reclassified (platform fees, or the liquidity fund before graduation)
      let algo = u64(CURVE.windowClaimed) < u64(CURVE.windowDeposits) ? u64(CURVE.windowRefund) - u64(CURVE.windowRefundPaid) : 0n
      if (!(v[CURVE.graduated] & 0x80)) {
        algo += u64(CURVE.realAlgo)
        if (!(v[CURVE.settled] & 0x80)) algo += u64(CURVE.windowDeposits)
      }
      api.add(ALGO, algo.toString())
    }
  }
}

// Open limit orders: the ALGO escrowed for buy orders and execution deposits, and the tokens of sell orders
async function ordersTvl(api) {
  const { e: escrowedAlgo } = await algorand.getAppGlobalState({ appId: ORDERS_APP_ID })
  api.add(ALGO, String(escrowedAlgo))
  const { assets } = await getAccountInfo(algorand.getApplicationAddress(ORDERS_APP_ID))
  const tokens = assets.map((a) => a['asset-id']).filter((id) => id !== ALGO && id !== QWOOP && id !== QWOOP_ALGO_LP)
  if (tokens.length) await sumTokens({ api, owner: algorand.getApplicationAddress(ORDERS_APP_ID), tokens })
}

// Tokens locked in the Locker, except $QWOOP (staking), its LP (pool2) and other Tinyman v2 LP tokens,
// whose liquidity is already counted in Tinyman's TVL
async function lockerTvl(api) {
  const owner = algorand.getApplicationAddress(LOCKER_APP_ID)
  const { assets } = await getAccountInfo(owner)
  const tokens = []
  for (const { 'asset-id': id, amount } of assets) {
    if (id === ALGO || id === QWOOP || id === QWOOP_ALGO_LP || !+amount) continue
    const asset = await getAssetInfoWithoutReserve(id)
    if (asset?.params?.['unit-name'] === 'TMPOOL2') continue
    tokens.push(id)
  }
  if (tokens.length) await sumTokens({ api, owner, tokens })
}

async function tvl(api) {
  await curvesTvl(api)
  await ordersTvl(api)
  await lockerTvl(api)
}

// $QWOOP locked in the Locker (governance votes are weighted by locked $QWOOP)
async function staking(api) {
  return sumTokens({ api, owner: algorand.getApplicationAddress(LOCKER_APP_ID), tokens: [QWOOP] })
}

// QWOOP/ALGO Tinyman v2 LP: locked forever in the factory since $QWOOP graduated, and locked in the Locker
async function pool2(api) {
  return sumTokens({
    api,
    owners: [...FACTORY_APP_IDS, LOCKER_APP_ID].map((id) => algorand.getApplicationAddress(id)),
    tokens: [QWOOP_ALGO_LP],
    tinymanLps: [[QWOOP_ALGO_LP]],
  })
}

module.exports = {
  timetravel: false,
  methodology:
    'TVL is the ALGO held by the Qwoop bonding curves for tokens that have not graduated yet (curve reserves, unsettled launch window deposits, and window refunds not paid yet, also for graduated tokens, read from the factory app boxes; accrued fees excluded), the ALGO and tokens escrowed in open limit orders, and tokens locked in the Qwoop Locker. Tinyman v2 LP tokens of graduated tokens and in the Locker are excluded, as that liquidity is counted by Tinyman. Staking is $QWOOP locked in the Locker. Pool2 is the QWOOP/ALGO Tinyman v2 LP locked in the factory and in the Locker.',
  algorand: {
    tvl,
    staking,
    pool2,
  },
}
