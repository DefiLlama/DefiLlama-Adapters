const { sumTokens, queryContractWithAbi } = require("../helper/chain/elrond");
const JEWEL_ONEDEX_FARM_SC_ABI = require("./jewel-onedex-farm.abi.json");
const sui = require("../helper/chain/sui");
const { isOwnToken, mvxApi, getAshFarms, addAshFarmPosition } = require("./mvx");


// ─── MultiversX contracts ───

const JEWEL_ONEDEX_FARM_SC_ADDRESS = "erd1qqqqqqqqqqqqqpgqm7exdla3rzshywy99pvlxzkr45wt9kjsdfys7qqpn0";
const JEWEL_HATOM_FARM_SC_ADDRESS = "erd1qqqqqqqqqqqqqpgqxdgq3ljejerqew4e22u0u5pr4vejx6p3dfysfwxqww";
const JEWEL_FLASH_MINT_SC_ADDRESS = "erd1qqqqqqqqqqqqqpgq2mj3hkm9qalzr92yxr6xdkey7yrsa8qcuslslkhnx6";
// lending pool the leveraged farms borrow from
const LENDING_POOL_FARMS = "erd1qqqqqqqqqqqqqpgq96n4gxvmw8nxgxud8nv8qmms5namspc5vmusg930sh";
// money markets: global (cross) pool and isolated borrow pools
const JEWEL_GLOBAL_POOL_SC_ADDRESS = "erd1qqqqqqqqqqqqqpgql32rvz84kfxnm4cvardr500pjqrt3pezdfys7ly0zx";
const JEWEL_BORROW_SC_ADDRESS = "erd1qqqqqqqqqqqqqpgqmq8x2w5r86zr6n62qhmlep32wvp3wx7qvmusrtsnfm";

// Minimal ABI types for the views read below
const ABI_TYPES = {
  HatomFarmContext: { type: 'struct', fields: [
    { name: 'hatom_money_market_address', type: 'Address' },
    { name: 'hatom_base_token_id', type: 'TokenIdentifier' },
    { name: 'hatom_ib_token_id', type: 'TokenIdentifier' },
    { name: 'min_deposit_amount', type: 'BigUint' },
    { name: 'max_debt_amount', type: 'BigUint' },
    { name: 'hatom_loop_count', type: 'u32' },
    { name: 'hatom_borrow_percent', type: 'u64' },
    { name: 'hatom_reward_token_ids', type: 'List<TokenIdentifier>' },
    { name: 'hatom_base_supply_amount', type: 'BigUint' },
    { name: 'hatom_base_debt_amount', type: 'BigUint' },
    { name: 'hatom_ib_supply_amount', type: 'BigUint' },
    { name: 'jewel_lend_borrow_amount', type: 'BigUint' },
    { name: 'hatom_farm_share', type: 'BigUint' },
    { name: 'hatom_farm_lender_share', type: 'BigUint' },
    { name: 'hatom_debt_share', type: 'BigUint' },
    { name: 'hatom_min_compound_amount', type: 'BigUint' },
    { name: 'hatom_farm_compound_pending_reward_amount', type: 'BigUint' },
    { name: 'number_of_positions', type: 'u32' },
  ] },
  FlashFarmContext: { type: 'struct', fields: [
    { name: 'farm_id', type: 'u32' },
    { name: 'farm_max_cap', type: 'BigUint' },
    { name: 'farm_base_token_id', type: 'TokenIdentifier' },
    { name: 'farm_deposit_token_id', type: 'TokenIdentifier' },
    { name: 'farm_debt_token_id', type: 'TokenIdentifier' },
    { name: 'min_deposit_base_amount', type: 'BigUint' },
    { name: 'farm_leverage_max_percent', type: 'u64' },
    { name: 'farm_base_supply_amount', type: 'BigUint' },
    { name: 'farm_base_borrow_amount', type: 'BigUint' },
    { name: 'farm_share', type: 'BigUint' },
    { name: 'farm_jwlegld_borrow_amount', type: 'BigUint' },
    { name: 'farm_jwlusd_borrow_amount', type: 'BigUint' },
    { name: 'farm_hatom_money_market_sc_address', type: 'Address' },
    { name: 'number_of_positions', type: 'u32' },
  ] },
  PoolContext: { type: 'struct', fields: [
    { name: 'token_id', type: 'TokenIdentifier' },
    { name: 'supplied_amount', type: 'BigUint' },
    { name: 'supplied_share', type: 'BigUint' },
    { name: 'debt_amount', type: 'BigUint' },
    { name: 'debt_share', type: 'BigUint' },
    { name: 'update_timestamp', type: 'u64' },
    { name: 'borrow_apr', type: 'BigUint' },
    { name: 'fee_amount', type: 'BigUint' },
  ] },
}


// ─── Sui constants ───

// Cetus farm pools: [farmPoolId, cetusPoolId, coinTypeA, coinTypeB]
const WUSDC = '0x5d4b302506645c37ff133b98c4b50a5ae14841659738d6d733d59d0d217a93bf::coin::COIN'
const USDC = '0xdba34672e30cb065b1f93e3ab55318768fd6fef66c15942c9f7cb846e2f900e7::usdc::USDC'
const SUI_TOKEN = '0x2::sui::SUI'
const DEEP = '0xdeeb7a4662eec9f2f3def03fb937a663dddaa2e215b8078a284d026b7946c270::deep::DEEP'
const HIPPO = '0x8993129d72e733985f7f1a00396cbd055bad6f817fee36576ce483c8bbb8b87b::sudeng::SUDENG'
const CETUS = '0x06864a6f921804860930db6ddbe2e16acdf8504495ea7481637a1c8b9a8fe54b::cetus::CETUS'
const SCA = '0x7016aae72cfc67f2fadf55769c0a7dd54291a583b63051a5ed71081cce836ac6::sca::SCA'
const WETH = '0xd0e89b2af5e4910726fbcd8b8dd37bb79b29e5f83f7491bca830e94f7f226d29::eth::ETH'
const NS = '0x5145494a5f5100e645e4b0aa950fa6b68f614e8c59e17bc5ded3495123a79178::ns::NS'

const CETUS_FARMS = [
  ['0x577c782c9119eeb01b398fd599cd80a16cea6c919ccbd47e4d565651bb0a6523', '0xcf994611fd4c48e277ce3ffd4d4364c914af2c3cbb05f7bf6facd371de688630', WUSDC, SUI_TOKEN],
  ['0x1c80fc6bd899ecf9b5b358ecb409dfd99f05e09fa5d1616b388c8b9d44a1ea1f', '0xb8d7d9e66a60c239e7a60110efcf8de6c705580ed924d0dde141f4a0e2c90105', USDC, SUI_TOKEN],
  ['0x270465121c8484ae0e73a092a8cec1e24811635e919e64312e6e95b205c1d5d7', '0xe01243f37f712ef87e556afb9b1d03d0fae13f96d324ec912daffc339dfdcbd2', DEEP, SUI_TOKEN],
  ['0x71619b98c505769094c36928e47b52d50faab921c54b117f47bf5847964591a4', '0xb785e6eed355c1f8367c06d2b0cb9303ab167f8359a129bb003891ee54c6fce0', HIPPO, SUI_TOKEN],
  ['0xa3747047222ef74dabfbfc4c2dc17b2129f8d16afd19b41699de610d69d57abf', '0x2e041f3fd93646dcc877f783c1f2b7fa62d30271bdef1f21ef002cebf857bded', CETUS, SUI_TOKEN],
  ['0x714f05c9ea04b6825abdab2cc669f37d2d15da0dd54376351dd1196ace98ad14', '0x9e59de50d9e5979fc03ac5bcacdb581c823dbd27d63a036131e17b391f2fac88', USDC, WETH],
  ['0x2863e3ee39208547634d7022b1e5c39fabed7a53750c3b1e4d520c518a8d7eeb', '0x3b13ac70030d587624e407bbe791160b459c48f1049e04269eb8ee731f5442b4', USDC, CETUS],
  ['0xdbc2660293cfa409e56611f0055330fd6276f1a50013be30ea0253671063296a', '0xaa72bd551b25715b8f9d72f226fa02526bdf2e085a86faec7184230c5209bb6e', SCA, SUI_TOKEN],
  ['0x02cecc9d22fa85c32b8b0af653c7e80bb3e35642329a8d9169d494923b8f5882', '0x5f755af8da348ef9f00ad339a26e24491b99ebef7cb5431ba76432245db33db5', USDC, SCA],
  ['0xd5206fb10f9c8c9efad787c62d153b8dd0774b9a23469bc2a9d1ee70f6cfa0e2', '0x763f63cbada3a932c46972c6c6dcf1abd8a9a73331908a1d7ef24c2232d85520', NS, SUI_TOKEN],
]

// Turbos farms (all full range): [farmId, turbosPoolId]. Coin types are read from the farm's position NFT.
const TURBOS_FARMS = [
  ['0x49430a5c50b7881bff875120607dc0f01b382c9fc214c353673ab9b3afac1ef6', '0xa0b55c090a286dfc77125231735077bc12a7bf865feb07accdac6f5be03f69b4'], // NS-SUI
  ['0xafd25f3aebae608d511054161c50a8c3e4ebca788467074d2ec4746f630f60cb', '0x77f786e7bbd5f93f7dc09edbcffd9ea073945564767b65cf605f388328449d50'], // SUI-USDC 0.3% (retired, still holds positions)
  ['0xf5dae3bc82fb2b7e4597414e7f3dba73e102ff27bfa13ca3b9855fb1c90f66e5', '0x0df4f02d0e210169cb6d5aabd03c3058328c06f2c4dbb0804faa041159c78443'], // SUI-USDC 0.05%
  ['0x9341e6fb99a4583741816368d568f2fd5313fb1c63fbba41accf148ac55b9862', '0x198af6ff81028c6577e94465d534c4e2cfcbbab06a95724ece7011c55a9d1f5a'], // DEEP-USDC
  ['0xcb2de867c014934909355a227c00b4edc616be4c993895964768f3835b8acedb', '0xd6147f5f50e2f9f593557e497c9ee0f2387652e2a4ad73ee28bd0bdef5e3f51d'], // LOFI-SUI
  ['0x1b4c5cec7557d6ba711743821088e3b08029f4207fa1ddd56263f36d6009d729', '0x5eb2dfcdd1b15d2021328258f6d5ec081e9a0cdcfa9e13a0eaeb9b5f7505ca78'], // SUI-wUSDC
  ['0x4413b862a5990a77eff3665ba41c56929504ca6d501fc379d1a2163235992680', '0x4f519b65c0e394b697d538ae3d6922c10f707a696208ea24cb3a69479aa24528'], // WAL-SUI
  ['0x586e46eb6ed38843e475274cace1514449da7530dacca6244a68c4300271509a', '0x835effa94dba86cf354ced62e33ce59ce6754cd0e57e7ee84a6ede2f7d7f8056'], // USDSUI-SUI
]

// Scallop leveraged farms: one obligation per farm, counted as collateral minus debt
const SCALLOP_OBLIGATION_IDS = [
  '0x5d1c3c7cb70264e8d92fe2d21022d2160dfbcb66298c2b423df47c8e3727dcb6', // suiUSDT / USDC
  '0xce71cb8739dd6edddc93b1f0c75ce88248f473cd5093c1a5e9457a6cf10a3fca', // sbwBTC / zwBTC
  '0x57f1998aad9521cf1d8a81bc0de64960c48dbdeba3a7ddf13ae76b79edfae54d', // xBTC / zwBTC
  '0x2ddab135d99317cb9d418ac87d5eea9d405c081d8c4bce3b1a377013b01d8820', // hBTC / zwBTC
]

// Vaults (share-token strategies). Each is valued from its own on-chain accounting plus, where the vault keeps
// its position in NAVI, the NAVI balances of the vault's account.
const NAVI_MAIN_STORAGE = '0xbb4e2f4b6205c2e2a2db47aeb4f830796ec7c005f88537ee775986639bc442fe'
const NAVI_LOOP_VAULTS = [
  '0x94c3f364febbf735aa11ddde01718a38bdf5478cb314f1bd0fc636b0b136d49c', // USDY loop
  '0x11307d2cdaac1b5f5ec615deb88987fec884bd2be80dac32b2f9160ad4dc8559', // USDsui vault
]
const JBTC_VAULT = '0xdc68d7a374c3f5f1738a53050552d3ff3e68e41acc9212e16c138c019005097c' // jBTC: zwBTC supply / xBTC borrow on NAVI
const HBTC_CARRY_VAULT = '0x06a05560bccef473cda5c2c5c4cab345f3849dc199d8c879ff026883cfdc5feb' // hBTC Carry: NAVI hbtc-usdc market + main market USDC
const EMBER_LOOP_VAULT = '0x93d1b8bb8e4c1debd62db8845c69d12dff7cf519f834166b378cba517840ac8a' // Ember Loop: eEARN collateral / USDC debt
const CURATED_USDC_VAULT = '0x95e2b7cab08907357b192722811f4dc8a9cc82f3d57df50a5168d9e1c0480ce1' // Curated USDC Vault: lends across NAVI/Scallop/Suilend


// ─── CLMM math ───

function parseI32Bits(field) {
  if (field === undefined || field === null) return 0
  const bits = typeof field === 'object' ? (field.fields?.bits ?? field.bits) : field
  const val = BigInt(bits)
  return Number(val >= 2n ** 31n ? val - 2n ** 32n : val)
}

function tickToSqrtPrice(tick) {
  return Math.sqrt(Math.pow(1.0001, tick))
}

function getCoinAmountsFromPosition(liquidity, currentSqrtPriceX64, tickLowerBits, tickUpperBits) {
  const currentSqrt = Number(currentSqrtPriceX64) / 2 ** 64
  const sqrtLower = tickToSqrtPrice(parseI32Bits(tickLowerBits))
  const sqrtUpper = tickToSqrtPrice(parseI32Bits(tickUpperBits))
  const liq = Number(liquidity)
  let amount0 = 0, amount1 = 0
  if (currentSqrt <= sqrtLower) {
    amount0 = liq * (1 / sqrtLower - 1 / sqrtUpper)
  } else if (currentSqrt >= sqrtUpper) {
    amount1 = liq * (sqrtUpper - sqrtLower)
  } else {
    amount0 = liq * (1 / currentSqrt - 1 / sqrtUpper)
    amount1 = liq * (currentSqrt - sqrtLower)
  }
  return { amount0: Math.floor(Math.abs(amount0)), amount1: Math.floor(Math.abs(amount1)) }
}


// ─── Sui helpers ───

// The farms hold their CLMM position in a Move `Option<T>`. The layout-based decoding of @defillama/sdk's Sui
// helper drops the value of a populated Option (it returns `fields: {}`), so these objects are read with
// `skipLayout`, where a populated Option comes back as the inner value and an empty one as null. Both shapes, and
// the JSON-RPC `{ vec: [...] }` shape, are handled.
function unwrapOption(option) {
  if (option === null || option === undefined) return undefined
  const inner = option.fields ?? option
  if (Array.isArray(inner.vec)) return inner.vec[0]?.fields ?? inner.vec[0]
  return Object.keys(inner).length ? inner : undefined
}

const typeArgs = (type) => typeArgsRaw(type).map(normalizeCoinType)
const typeArgsRaw = (type) => {
  const args = []
  let depth = 0, cur = ''
  for (const c of type.slice(type.indexOf('<') + 1, type.lastIndexOf('>'))) {
    if (c === '<') depth++
    if (c === '>') depth--
    if (c === ',' && depth === 0) { args.push(cur.trim()); cur = ''; continue }
    cur += c
  }
  if (cur.trim()) args.push(cur.trim())
  return args
}

// Coin types in the form DefiLlama prices them: `0x2::sui::SUI` for the framework, a full 64-hex address otherwise
// (object types come back with leading zeros stripped, NAVI/Turbos store them without the 0x prefix)
function normalizeCoinType(coinType) {
  const [address, ...rest] = coinType.replace(/^0x/, '').split('::')
  const short = address.replace(/^0+/, '')
  return [short.length <= 2 ? '0x' + short : '0x' + short.padStart(64, '0'), ...rest].join('::')
}

// NAVI balances of `owner` for reserve `asset` of a NAVI market (storage): supply minus borrow, in coin units
const naviReservesCache = {}
async function addNaviPosition(api, { storage, asset, owner, decimals }) {
  if (!naviReservesCache[storage]) naviReservesCache[storage] = sui.getObject(storage).then(s => s.fields.reserves.fields.id.id)
  const reservesId = await naviReservesCache[storage]
  const reserve = (await sui.getDynamicFieldObject(reservesId, asset, { idType: 'u8' })).fields.value.fields
  const coin = normalizeCoinType(reserve.coin_type)
  const sides = [
    [reserve.supply_balance.fields.user_state.fields.id.id, reserve.current_supply_index, 1n],
    [reserve.borrow_balance.fields.user_state.fields.id.id, reserve.current_borrow_index, -1n],
  ]
  for (const [table, index, sign] of sides) {
    const scaled = await getTableValue(table, owner)
    if (!scaled) continue
    // NAVI keeps balances scaled by the index (1e27) and normalised to 9 decimals
    const amount9 = BigInt(scaled) * BigInt(index) / 10n ** 27n
    const amount = decimals >= 9 ? amount9 * 10n ** BigInt(decimals - 9) : amount9 / 10n ** BigInt(9 - decimals)
    api.add(coin, (sign * amount).toString())
  }
}

// Table<address, u256> lookup; an address with no entry has no balance
async function getTableValue(table, address) {
  const entry = await sui.getDynamicFieldObject(table, address, { idType: 'address' })
  return entry?.fields?.value
}

const idle = (fields) => BigInt(fields.pending || 0) + BigInt(fields.buffer || 0) + BigInt(fields.claim_pool || 0)


// ─── Sui TVL ───

async function suiFarmsTvl(api) {
  // Cetus CLMM farms
  const [cetusFarms, cetusPools] = await Promise.all([
    sui.getObjects(CETUS_FARMS.map(f => f[0]), { skipLayout: true }),
    sui.getObjects(CETUS_FARMS.map(f => f[1])),
  ])
  CETUS_FARMS.forEach(([, , coinA, coinB], i) => {
    const farm = cetusFarms[i]
    const pool = cetusPools[i]
    if (!farm || !pool) throw new Error(`jewelswap: cetus farm ${CETUS_FARMS[i][0]} not found`)
    // balances sitting in the farm outside the CLMM position
    api.add(coinA, farm.fields.surplus_balance_a || 0)
    api.add(coinB, farm.fields.surplus_balance_b || 0)
    const pos = unwrapOption(farm.fields.cetus_position)
    if (pos?.liquidity && Number(pos.liquidity) > 0) {
      const { amount0, amount1 } = getCoinAmountsFromPosition(pos.liquidity, pool.fields.current_sqrt_price, pos.tick_lower_index, pos.tick_upper_index)
      api.add(coinA, amount0)
      api.add(coinB, amount1)
    }
  })

  // Turbos CLMM farms. The farm holds a Turbos position NFT, which only references the Position object
  // (liquidity and ticks live there) and carries the pair's coin types.
  const [turbosFarms, turbosPools] = await Promise.all([
    sui.getObjects(TURBOS_FARMS.map(f => f[0]), { skipLayout: true }),
    sui.getObjects(TURBOS_FARMS.map(f => f[1])),
  ])
  const nfts = turbosFarms.map(farm => unwrapOption(farm?.fields?.turbos_position_nft))
  const positionIds = nfts.map(nft => nft?.position_id).filter(Boolean)
  const positions = positionIds.length ? await sui.getObjects(positionIds) : []
  const positionById = Object.fromEntries(positions.map(p => [p.fields.id.id, p.fields]))
  for (let i = 0; i < TURBOS_FARMS.length; i++) {
    const farm = turbosFarms[i]
    const pool = turbosPools[i]
    if (!farm || !pool) throw new Error(`jewelswap: turbos farm ${TURBOS_FARMS[i][0]} not found`)
    const nft = nfts[i]
    const position = nft && positionById[nft.position_id]
    if (position && Number(position.liquidity) > 0) {
      const coinA = normalizeCoinType(nft.coin_type_a?.fields?.name ?? nft.coin_type_a?.name ?? nft.coin_type_a)
      const coinB = normalizeCoinType(nft.coin_type_b?.fields?.name ?? nft.coin_type_b?.name ?? nft.coin_type_b)
      const { amount0, amount1 } = getCoinAmountsFromPosition(position.liquidity, pool.fields.sqrt_price, position.tick_lower_index, position.tick_upper_index)
      api.add(coinA, amount0)
      api.add(coinB, amount1)
    }
    // rewards collected for the farm's users and not compounded yet (protocol_assets are fees, not user funds)
    await addBagBalances(api, farm.fields.compounding_assets)
  }

  // Scallop leveraged farms: collateral minus debt
  const obligations = await sui.getObjects(SCALLOP_OBLIGATION_IDS)
  for (const [i, obligation] of obligations.entries()) {
    if (!obligation) throw new Error(`jewelswap: scallop obligation ${SCALLOP_OBLIGATION_IDS[i]} not found`)
    const tables = [
      [obligation.fields.collaterals?.fields?.table?.fields?.id?.id, 1],
      [obligation.fields.debts?.fields?.table?.fields?.id?.id, -1],
    ]
    for (const [parent, sign] of tables) {
      if (!parent) continue
      const entries = await sui.getDynamicFieldObjects({ parent })
      for (const entry of entries) {
        const coinType = entry.fields?.name?.fields?.name
        const amount = entry.fields?.value?.fields?.amount || 0
        if (!coinType || Number(amount) <= 0) continue
        api.add(normalizeCoinType(coinType), sign * Number(amount))
      }
    }
  }
}

// Sums a Bag of `Balance<T>` keyed by coin type
async function addBagBalances(api, bag) {
  const parent = bag?.fields?.id?.id ?? bag?.id?.id
  if (!parent || Number(bag?.fields?.size ?? bag?.size) === 0) return
  const entries = await sui.getDynamicFieldObjects({ parent })
  for (const entry of entries) {
    const name = entry.fields?.name
    const coinType = typeof name === 'string' ? name : name?.fields?.name
    const balance = entry.fields?.value?.fields?.value ?? entry.fields?.value
    if (!coinType || !balance || Number(balance) <= 0) continue
    api.add(normalizeCoinType(coinType), balance)
  }
}

async function suiVaultsTvl(api) {
  const [usdyLoop, usdsuiVault, jbtc, carry, ember, curated] = await sui.getObjects([...NAVI_LOOP_VAULTS, JBTC_VAULT, HBTC_CARRY_VAULT, EMBER_LOOP_VAULT, CURATED_USDC_VAULT])

  // NAVI loop vaults: idle asset + the vault account's NAVI position in the same asset
  for (const vault of [usdyLoop, usdsuiVault]) {
    const [asset] = typeArgs(vault.type)
    api.add(asset, idle(vault.fields).toString())
    await addNaviPosition(api, { storage: NAVI_MAIN_STORAGE, asset: vault.fields.asset, owner: vault.fields.owner, decimals: Number(vault.fields.decimals) })
  }

  // jBTC: idle zwBTC + zwBTC supplied / xBTC borrowed on NAVI
  {
    const f = jbtc.fields
    const [coinA] = typeArgs(jbtc.type)
    api.add(coinA, idle(f).toString())
    await addNaviPosition(api, { storage: f.storage, asset: f.asset_a, owner: f.owner, decimals: Number(f.decimals_a) })
    await addNaviPosition(api, { storage: f.storage, asset: f.asset_d, owner: f.owner, decimals: Number(f.decimals_d) })
  }

  // hBTC Carry: idle hBTC + hBTC supplied / USDC borrowed in NAVI's isolated market + USDC supplied in the main market
  {
    const f = carry.fields
    const m = f.markets.fields
    const [coinA] = typeArgs(carry.type)
    api.add(coinA, idle(f).toString())
    await addNaviPosition(api, { storage: m.iso, asset: m.iso_asset_a, owner: f.owner, decimals: Number(f.decimals_a) })
    await addNaviPosition(api, { storage: m.iso, asset: m.iso_asset_d, owner: f.owner, decimals: Number(f.decimals_d) })
    await addNaviPosition(api, { storage: m.main, asset: m.main_asset_d, owner: f.owner, decimals: Number(f.decimals_d) })
  }

  // Ember Loop: idle USDC + per leg eEARN collateral minus USDC debt (the vault's attested leg balances)
  {
    const [usdc, eearn] = typeArgs(ember.type)
    api.add(usdc, idle(ember.fields).toString())
    for (const leg of ember.fields.legs) {
      api.add(eearn, leg.fields.collateral)
      api.add(usdc, '-' + leg.fields.debt)
    }
  }

  // Curated USDC Vault: idle + claim pool + the value each lender adapter reports
  {
    const [usdc] = typeArgs(curated.type)
    api.add(usdc, curated.fields.idle)
    api.add(usdc, curated.fields.claim_pool)
    for (const adapter of curated.fields.adapters) api.add(usdc, adapter.fields.value)
  }
}

async function suiTvl(api) {
  await suiFarmsTvl(api)
  await suiVaultsTvl(api)
}


// ─── MultiversX TVL ───

async function elrondTvl(api) {
  await ashswapFarms(api)
  await oneDexFarm(api)
  await hatomFarms(api)
  await flashMintFarms(api)
  // idle liquidity of the farms' lending pool and of the money markets; JewelSwap's own tokens are left out
  const owners = [LENDING_POOL_FARMS, JEWEL_GLOBAL_POOL_SC_ADDRESS, JEWEL_BORROW_SC_ADDRESS]
  const held = await Promise.all(owners.map(owner => mvxApi(`/accounts/${owner}/tokens?size=1000&fields=identifier`)))
  const ownTokens = [...new Set(held.flat().map(t => t.identifier).filter(isOwnToken))]
  return sumTokens({ owners, balances: api.getBalances(), blacklistedTokens: ownTokens })
}

// Leveraged AshSwap farms: each farm keeps one farm-token position, converted to LP and then to the pool's tokens
async function ashswapFarms(api) {
  const farms = await getAshFarms(api)
  for (const farm of farms)
    await addAshFarmPosition(api, farm.farm_token_id, farm.farm_token_nonce, farm.farm_token_amount)
}

async function oneDexFarm(api) {
  const farms = await queryContractWithAbi({
    target: JEWEL_ONEDEX_FARM_SC_ADDRESS,
    funcName: 'viewFarms',
    outputType: 'List<FarmContext>',
    abiTypes: JEWEL_ONEDEX_FARM_SC_ABI.types,
  })
  farms.forEach((farm) => {
    if (Number(farm.lp_token_supply) === 0) return
    const ratio = farm.lp_token_amount / farm.lp_token_supply
    for (const [token, reserve] of [[farm.first_token_id, farm.first_token_reserve], [farm.second_token_id, farm.second_token_reserve]])
      if (!isOwnToken(token)) api.add(token, reserve * ratio)
  })
}

// Hatom farms: user deposits supplied to Hatom's money markets, net of any Hatom debt
async function hatomFarms(api) {
  const farms = await queryContractWithAbi({ target: JEWEL_HATOM_FARM_SC_ADDRESS, funcName: 'viewFarms', outputType: 'List<HatomFarmContext>', abiTypes: ABI_TYPES })
  for (const farm of farms)
    api.add(farm.hatom_base_token_id, (BigInt(farm.hatom_base_supply_amount) - BigInt(farm.hatom_base_debt_amount)).toString())
}

// Flash-mint farms: the base asset supplied to Hatom, minus the part that was bought with flash-minted JWLEGLD/JWLUSD
// (so only the users' own equity counts). The JWLEGLD farm is skipped: its base is JWLEGLD, whose EGLD backing is
// counted by the liquid staking adapter.
async function flashMintFarms(api) {
  const farms = await queryContractWithAbi({ target: JEWEL_FLASH_MINT_SC_ADDRESS, funcName: 'viewFarms', outputType: 'List<FlashFarmContext>', abiTypes: ABI_TYPES })
  for (const farm of farms) {
    if (isOwnToken(farm.farm_base_token_id)) continue
    api.add(farm.farm_base_token_id, (BigInt(farm.farm_base_supply_amount) - BigInt(farm.farm_base_borrow_amount)).toString())
  }
}

async function globalPoolBorrowed(api) {
  const pools = await queryContractWithAbi({ target: JEWEL_GLOBAL_POOL_SC_ADDRESS, funcName: 'viewPoolContexts', outputType: 'List<PoolContext>', abiTypes: ABI_TYPES })
  for (const pool of pools)
    if (!isOwnToken(pool.token_id)) api.add(pool.token_id, pool.debt_amount)
}

module.exports = {
  timetravel: false,
  doublecounted: true,
  methodology: 'MultiversX: leveraged AshSwap farm positions (unwrapped to the pool tokens), OneDex and Hatom farms, flash-mint farms net of their flash-minted debt, and idle liquidity in the farms lending pool and the money markets. Sui: Cetus, Turbos and Scallop leveraged farms, plus the NAVI/Ember loop, jBTC, hBTC Carry and Curated USDC vaults. JewelSwap derivative tokens (JWLEGLD, JWLUSD, JWLASH, ...) are excluded here because their backing is counted by the liquid staking adapter.',
  elrond: {
    tvl: elrondTvl,
    borrowed: globalPoolBorrowed,
  },
  sui: {
    tvl: suiTvl,
  },
};
