// MultiversX helpers shared by the JewelSwap adapters (lev-farming, liq-staking)
const { get } = require('../helper/http')
const { getEnv } = require('../helper/env')
const { queryContractWithAbi, toBech32 } = require('../helper/chain/elrond')

// JewelSwap's leveraged AshSwap farm contract; its viewFarms lists every AshSwap pool JewelSwap uses
const JEWEL_ASHSWAP_FARM_SC_ADDRESS = 'erd1qqqqqqqqqqqqqpgqlnxy2hmvs8qxr6ezq2wmggn7ev62cjp6vmusvdral4'
const ABI_TYPES = {
  AshFarmContext: { type: 'struct', fields: [
    { name: 'farm_id', type: 'u32' },
    { name: 'dex_pool_address', type: 'Address' },
    { name: 'dex_farm_address', type: 'Address' },
    { name: 'token_ids', type: 'List<TokenIdentifier>' },
    { name: 'lp_token_id', type: 'TokenIdentifier' },
    { name: 'farm_token_id', type: 'TokenIdentifier' },
    { name: 'farm_token_nonce', type: 'u64' },
    { name: 'farm_token_amount', type: 'BigUint' },
    { name: 'min_deposit_base_token', type: 'TokenIdentifier' },
    { name: 'min_deposit_base_amount', type: 'BigUint' },
    { name: 'pending_reward_token_amount', type: 'BigUint' },
    { name: 'borrow_amounts', type: 'List<BigUint>' },
    { name: 'farm_shares_per_token', type: 'List<BigUint>' },
    { name: 'borrow_shares_per_token', type: 'List<BigUint>' },
    { name: 'total_farm_share', type: 'BigUint' },
    { name: 'opened_position_count', type: 'u32' },
  ] },
}

// JewelSwap's own derivative and receipt tokens: JWLEGLD/SJWLEGLD/UJWLEGLD, JWLUSD, JWLASH, JWLHTM, JWLXMEX, ...
// and the global pool receipts (JIUSDC, JIEGLD, ...). Their backing is counted where it is actually held (the liquid
// staking contract, the stablecoin's Hatom reserves), so counting them again inside LPs or lending pools would count
// the same assets twice.
const isOwnToken = (token) => /^[SU]?JWL[A-Z]*-[0-9a-f]{6}$/.test(token) || /^JI[A-Z]+-[0-9a-f]{6}$/.test(token)

const mvxApi = (path) => get(`${getEnv('MULTIVERSX_RPC')}${path}`)

function readBigUint(buf, offset) {
  const len = buf.readUInt32BE(offset)
  const value = len ? BigInt('0x' + buf.subarray(offset + 4, offset + 4 + len).toString('hex')) : 0n
  return [value, offset + 4 + len]
}

// AshSwap farm tokens are not 1:1 with the LP they were minted for. The nonce's attributes carry
// (reward_per_share, slope_used, booster, initial_farm_amount, initial_farming_amount, ...), and
// LP = amount * initial_farming_amount / initial_farm_amount.
async function ashFarmTokenToLp(collection, nonce, amount) {
  amount = BigInt(amount)
  if (amount === 0n) return 0n
  let nonceHex = BigInt(nonce).toString(16)
  if (nonceHex.length % 2) nonceHex = '0' + nonceHex
  const { attributes } = await mvxApi(`/nfts/${collection}-${nonceHex}`)
  const buf = Buffer.from(attributes, 'base64')
  let offset = 0
  for (let i = 0; i < 2; i++) [, offset] = readBigUint(buf, offset)
  offset += 32 // booster address
  const [farmAmount, next] = readBigUint(buf, offset)
  const [farmingAmount] = readBigUint(buf, next)
  if (farmAmount === 0n) throw new Error(`ashswap farm token ${collection}-${nonceHex}: empty attributes`)
  return amount * farmingAmount / farmAmount
}

// Adds the underlying tokens of `lpAmount` AshSwap LP, pro rata of the pool's reserves. `filter` decides which
// underlying tokens are counted (by default everything except JewelSwap's own tokens).
async function addAshLpUnderlying(api, { lpToken, lpAmount, pool, tokens, filter = (t) => !isOwnToken(t) }) {
  lpAmount = BigInt(lpAmount)
  if (lpAmount === 0n) return
  const lpCache = cacheFor(api).lp
  if (!lpCache[lpToken]) lpCache[lpToken] = (async () => {
    const [lp, reserves] = await Promise.all([
      mvxApi(`/tokens/${lpToken}`),
      mvxApi(`/accounts/${pool}/tokens?identifiers=${tokens.join(',')}&size=${tokens.length}`),
    ])
    const supply = BigInt(lp.initialMinted || 0) + BigInt(lp.minted || 0) - BigInt(lp.burnt || 0)
    return { supply, reserves }
  })()
  const { supply, reserves } = await lpCache[lpToken]
  if (supply <= 0n) return
  for (const { identifier, balance } of reserves) {
    if (!tokens.includes(identifier) || !filter(identifier)) continue
    api.add(identifier, (BigInt(balance) * lpAmount / supply).toString())
  }
}

// per-run caches, keyed by the run's api object
const runCache = new WeakMap()
const cacheFor = (api) => {
  if (!runCache.has(api)) runCache.set(api, { lp: {} })
  return runCache.get(api)
}

function getAshFarms(api) {
  const cache = cacheFor(api)
  if (!cache.farms) cache.farms = queryContractWithAbi({ target: JEWEL_ASHSWAP_FARM_SC_ADDRESS, funcName: 'viewFarms', outputType: 'List<AshFarmContext>', abiTypes: ABI_TYPES })
  return cache.farms
}

// Adds the underlying (non-JewelSwap) tokens of an AshSwap farm-token or LP position held by a JewelSwap contract
async function addAshFarmPosition(api, token, nonce, amount) {
  if (BigInt(amount) === 0n) return
  const farms = await getAshFarms(api)
  const farm = farms.find(f => f.farm_token_id === token || f.lp_token_id === token)
  if (!farm) throw new Error(`jewelswap: unknown AshSwap farm/LP token ${token}`)
  const lpAmount = token === farm.lp_token_id ? BigInt(amount) : await ashFarmTokenToLp(token, nonce, amount)
  await addAshLpUnderlying(api, {
    lpToken: farm.lp_token_id,
    lpAmount,
    pool: toBech32(farm.dex_pool_address),
    tokens: farm.token_ids.filter(t => t !== farm.lp_token_id),
  })
}

module.exports = {
  getAshFarms,
  addAshFarmPosition,
  isOwnToken,
  mvxApi,
  ashFarmTokenToLp,
  addAshLpUnderlying,
}
