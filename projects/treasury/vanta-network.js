const sdk = require('@defillama/sdk')
const { rpc, getFinalizedHead, getBalance, keyHex } = require('../helper/chain/bittensor')

const { ScaleReader, ss58Decode } = sdk.chains.substrate

// Vanta Network (Bittensor SN8) subnet owner / primary treasury coldkey.
// Holds SN8 alpha (including the 990,000 alpha perpetual conviction lock) and free TAO.
// Source: https://taostats.io/account/5F6tnxzAAxbhaWRmeUmB63JEM3VXBNSmqb3AwYJVDStQjw8y
const TREASURY = '5F6tnxzAAxbhaWRmeUmB63JEM3VXBNSmqb3AwYJVDStQjw8y'
const ROOT_NETUID = 0
const VANTA_NETUID = 8

// Decodes Vec<StakeInfo> returned by StakeInfoRuntimeApi_get_stake_info_for_coldkey:
// { hotkey: AccountId32, coldkey: AccountId32, netuid: Compact<u16>, stake: Compact<u64>,
//   locked: Compact<u64>, emission: Compact<u64>, tao_emission: Compact<u64>, drain: Compact<u64>, is_registered: bool }
async function getColdkeyStakes(address, at) {
  const raw = await rpc('state_call', ['StakeInfoRuntimeApi_get_stake_info_for_coldkey', keyHex(ss58Decode(address)), at])
  const reader = new ScaleReader(raw)
  const stakes = reader.vec((r) => {
    r.skip(64) // hotkey (32B) + coldkey (32B)
    const netuid = Number(r.compact())
    const stake = r.compact()
    r.compact() // locked
    r.compact() // emission
    r.compact() // tao_emission
    r.compact() // drain
    r.bool() // is_registered
    return { netuid, stake }
  })
  if (reader.remaining !== 0)
    throw new Error(`vanta-network: unexpected ${reader.remaining} trailing bytes in StakeInfo response`)
  return stakes
}

async function tvl(api) {
  const at = await getFinalizedHead()
  const [freeTao, stakes] = await Promise.all([
    getBalance(TREASURY, at),
    getColdkeyStakes(TREASURY, at),
  ])
  let rootRao = 0n
  for (const { netuid, stake } of stakes)
    if (netuid === ROOT_NETUID) rootRao += stake
  api.addCGToken('bittensor', freeTao + Number(rootRao) / 1e9)
}

async function ownTokens(api) {
  const at = await getFinalizedHead()
  const stakes = await getColdkeyStakes(TREASURY, at)
  let alphaRao = 0n
  for (const { netuid, stake } of stakes)
    if (netuid === VANTA_NETUID) alphaRao += stake
  api.addCGToken('proprietary-trading-network', Number(alphaRao) / 1e9)
}

module.exports = {
  timetravel: false,
  methodology:
    'Counts the Bittensor SN8 owner / primary treasury wallet (5F6tnxzAAxbhaWRmeUmB63JEM3VXBNSmqb3AwYJVDStQjw8y), read directly from public Subtensor RPC at the finalized head. Free TAO and root (netuid 0) staked TAO are counted under treasury; SN8 alpha (including the perpetual conviction lock held inside the wallet) is counted once under ownTokens. Vanta Trading operational/reserve wallets and the pooled miner collateral vault are excluded.',
  bittensor: {
    tvl,
    ownTokens,
  },
}
