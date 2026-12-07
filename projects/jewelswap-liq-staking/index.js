const ADDRESSES = require('../helper/coreAssets.json')
const { getTokenData, queryContractWithAbi } = require('../helper/chain/elrond')
const { nullAddress } = require('../helper/tokenMapping')
const { isOwnToken, mvxApi, getAshFarms, addAshFarmPosition } = require('../jewelswap-lev-farming/mvx')
const sui = require('../helper/chain/sui')
const radixdlt = require('../helper/chain/radixdlt')

// Sui object IDs
const NATIVE_POOL_ID = '0xed91ba2662e6f615d74614484d3a04373b2a1bb4c56e2ae1dda655141e6306bf'
const TOKEN_INFO_CETUS_ID = '0x084b2bf92e36dec2d8fbc4330e756263d59e5c3e3ed1cf4863e05c74d1fdefde'
const TOKEN_INFO_SCA_ID = '0x89f42e78ccc517f6641d10163ed39dd6a464d9a01a8d67ea5eb1d7b52782a89f'

// Sui token types
const CETUS = '0x06864a6f921804860930db6ddbe2e16acdf8504495ea7481637a1c8b9a8fe54b::cetus::CETUS'
const SCA = '0x7016aae72cfc67f2fadf55769c0a7dd54291a583b63051a5ed71081cce836ac6::sca::SCA'
const SUI_TOKEN = ADDRESSES.sui.SUI
// MultiversX contracts
const JEWEL_LIQUID_STAKING_SC_ADDRESS = 'erd1qqqqqqqqqqqqqpgqx6833qjac6uqztgsa8jhlztexucke0hrdfys6wd7qt' // JWLEGLD
const JEWEL_STABLECOIN_SC_ADDRESS = 'erd1qqqqqqqqqqqqqpgq77f8cz5c26r7j4n08lndc8mrqc6x397edfysshzfg6' // JWLUSD
// Derivative-token contracts (JWLASH, JWLHTM, JWLUTK, JWLMEX/JWLXMEX, JWLITHEUM, JWLTADA). Their liquid reserves and the
// external side of the protocol-owned AshSwap LP they hold are counted; JewelSwap's own tokens are not.
const DERIVATIVE_CONTRACTS = [
  'erd1qqqqqqqqqqqqqpgqhw2s04kx5crn2yvx5p253aa8fmganjjqdfysjvnluz', // JWLASH
  'erd1qqqqqqqqqqqqqpgqrhulnk8ughrghu9vyuy5hatd2nmaewnfvmuswq0wsv', // JWLHTM
  'erd1qqqqqqqqqqqqqpgqmnr9vuvmel3gaa75t4wkwddtlvj3948kvmusmhvp7g', // JWLUTK
  'erd1qqqqqqqqqqqqqpgqa4ws73d57lvsgvm7cn63rx8rt3ks44pqvmus39n5z6', // JWLMEX / JWLXMEX
  'erd1qqqqqqqqqqqqqpgqhmxwuf9qw3fthy43gw9qz9zqd9elrge4vmusxua78k', // JWLITHEUM
  'erd1qqqqqqqqqqqqqpgqwjpvqpv36ujpaqmj7kh8flvwaqy0mjqhvmusma3y0w', // JWLTADA
]

const ABI_TYPES = {
  LsStatsContext: { type: 'struct', fields: [
    { name: 'prestaked_egld_amount', type: 'BigUint' },
    { name: 'staked_egld_reserve', type: 'BigUint' },
    { name: 'preunstaked_egld_amount', type: 'BigUint' },
    { name: 'unstaked_egld_reserve', type: 'BigUint' },
    { name: 'jwlegld_supply', type: 'BigUint' },
    { name: 'delegating_egld_amount', type: 'BigUint' },
    { name: 'undelegating_egld_amount', type: 'BigUint' },
    { name: 'unstake_token_supply', type: 'BigUint' },
    { name: 'unbonded_egld_amount', type: 'BigUint' },
    { name: 'jwlegld_pool_reserve', type: 'BigUint' },
    { name: 'sjwlegld_pool_reserve', type: 'BigUint' },
  ] },
  EsdtTokenPayment: { type: 'struct', fields: [
    { name: 'token_identifier', type: 'TokenIdentifier' },
    { name: 'token_nonce', type: 'u64' },
    { name: 'amount', type: 'BigUint' },
  ] },
  StableStatsContext: { type: 'struct', fields: [
    { name: 'hatom_base_current_reserves', type: 'List<BigUint>' },
    { name: 'hatom_ib_token_reserves', type: 'List<BigUint>' },
    { name: 'jwlusd_supply', type: 'BigUint' },
    { name: 'jwlusd_pool_reserve', type: 'BigUint' },
    { name: 'sjwlusd_pool_reserve', type: 'BigUint' },
    { name: 'unbonding_jwlusd_reserve', type: 'BigUint' },
  ] },
  StableCommonContext: { type: 'struct', fields: [
    { name: 'jewel_ashswap_farm_address', type: 'Address' },
    { name: 'jewel_swap_router_address', type: 'Address' },
    { name: 'hatom_controller_address', type: 'Address' },
    { name: 'hatom_base_token_ids', type: 'List<TokenIdentifier>' },
    { name: 'hatom_mm_addresses', type: 'List<Address>' },
    { name: 'hatom_ib_token_ids', type: 'List<TokenIdentifier>' },
    { name: 'hatom_reward_token_ids', type: 'List<TokenIdentifier>' },
    { name: 'fee_percent', type: 'u64' },
    { name: 'fee_address', type: 'Address' },
    { name: 'jwlusd_token', type: 'TokenIdentifier' },
    { name: 'sjwlusd_token', type: 'TokenIdentifier' },
    { name: 'unstake_token', type: 'TokenIdentifier' },
  ] },
}
const query = (target, funcName, outputType) => queryContractWithAbi({ target, funcName, outputType, abiTypes: ABI_TYPES })

// Radix component address
const RADIX_COMPONENT = 'component_rdx1cpfd7h09g5v5rsydg4796a3vthsalqae7cdlzytesh429mx4fkk26d'

async function suiTvl(api) {
  const [nativePool, cetusInfo, scaInfo] = await sui.getObjects([NATIVE_POOL_ID, TOKEN_INFO_CETUS_ID, TOKEN_INFO_SCA_ID])

  // jwlSUI: vault + pending stake + pending liquidity + delegated to validators
  if (nativePool) {
    api.add(SUI_TOKEN, nativePool.fields?.sui_vault || 0)
    api.add(SUI_TOKEN, nativePool.fields?.total_sui_to_stake || 0)
    api.add(SUI_TOKEN, nativePool.fields?.total_sui_to_add_liquidity || 0)
    const vaultsTableId = nativePool.fields?.validator_set?.fields?.vaults?.fields?.id?.id
    if (vaultsTableId) {
      const vaultEntries = await sui.getDynamicFieldObjects({ parent: vaultsTableId })
      for (const entry of vaultEntries) {
        api.add(SUI_TOKEN, entry.fields?.value?.fields?.total_staked || 0)
      }
    }
  }

  // jwlCETUS: vault + xCETUS (locked in Cetus governance) + pending
  if (cetusInfo) {
    api.add(CETUS, cetusInfo.fields?.cetus_vault || 0)
    api.add(CETUS, cetusInfo.fields?.total_cetus_staked || 0)
    api.add(CETUS, cetusInfo.fields?.total_cetus_to_stake || 0)
    api.add(CETUS, cetusInfo.fields?.total_cetus_to_add_liquidity || 0)
  }

  // jwlSCA: vault + veSCA (locked in Scallop governance) + pending
  if (scaInfo) {
    api.add(SCA, scaInfo.fields?.sca_vault || 0)
    api.add(SCA, scaInfo.fields?.total_sca_staked || 0)
    api.add(SCA, scaInfo.fields?.total_sca_to_stake || 0)
    api.add(SCA, scaInfo.fields?.total_sca_to_add_liquidity || 0)
  }
}

async function elrondTvl(api) {
  // JWLEGLD: EGLD actually held for the token, i.e. delegated to staking providers, waiting to be delegated, or
  // unbonded for claims. (The JWLEGLD supply is not used: part of it was flash-minted without EGLD behind it.)
  const ls = await query(JEWEL_LIQUID_STAKING_SC_ADDRESS, 'viewStatsContext', 'LsStatsContext')
  api.add(nullAddress, (BigInt(ls.staked_egld_reserve) + BigInt(ls.prestaked_egld_amount) + BigInt(ls.unstaked_egld_reserve)).toString())
  // JWLEGLD protocol-owned liquidity: WEGLD/SEGLD side of the AshSwap farm positions and of the resting LP
  for (const view of ['getFarmTokenPayment', 'getJwlegldSegldFarmTokenPayment', 'getPolLpTokenPayment', 'getPolSegldLpTokenPayment']) {
    const { token_identifier, token_nonce, amount } = await query(JEWEL_LIQUID_STAKING_SC_ADDRESS, view, 'EsdtTokenPayment')
    if (token_identifier) await addAshFarmPosition(api, token_identifier, token_nonce, amount)
  }

  // JWLUSD: the USDC/USDT it holds in Hatom (the JWLUSD supply is not used, it is largely flash-minted)
  const [stableCommon, stableStats] = await Promise.all([
    query(JEWEL_STABLECOIN_SC_ADDRESS, 'viewCommonContext', 'StableCommonContext'),
    query(JEWEL_STABLECOIN_SC_ADDRESS, 'viewStatsContext', 'StableStatsContext'),
  ])
  stableCommon.hatom_base_token_ids.forEach((token, i) => api.add(token, stableStats.hatom_base_current_reserves[i]))
  await addDerivativeReserves(api, JEWEL_STABLECOIN_SC_ADDRESS)

  // JWLASH: 1:1 claim on ASH locked for good as veASH, counted by its supply
  const jwlash = await getTokenData('JWLASH-f362b9')
  api.add('JWLASH-f362b9', (BigInt(jwlash.minted) - BigInt(jwlash.burnt)).toString())

  for (const owner of DERIVATIVE_CONTRACTS) await addDerivativeReserves(api, owner)
}

// Liquid tokens and AshSwap farm/LP positions held by a JewelSwap contract, JewelSwap's own tokens excluded
async function addDerivativeReserves(api, owner) {
  const [tokens, nfts, farms] = await Promise.all([
    mvxApi(`/accounts/${owner}/tokens?size=1000`),
    mvxApi(`/accounts/${owner}/nfts?size=1000&type=MetaESDT`),
    getAshFarms(api),
  ])
  const lpTokens = new Set(farms.map(f => f.lp_token_id))
  const farmTokens = new Set(farms.map(f => f.farm_token_id))
  for (const { identifier, balance } of tokens) {
    if (isOwnToken(identifier)) continue
    if (lpTokens.has(identifier)) await addAshFarmPosition(api, identifier, 0, balance)
    else api.add(identifier, balance)
  }
  for (const { collection, nonce, balance } of nfts)
    if (farmTokens.has(collection)) await addAshFarmPosition(api, collection, nonce, balance)
}

async function radixTvl(api) {
  return radixdlt.sumTokens({ owner: RADIX_COMPONENT, api, transformLSU: true })
}

module.exports = {
  doublecounted: true,
  elrond: { tvl: elrondTvl },
  sui: { tvl: suiTvl },
  radixdlt: { tvl: radixTvl },
}
