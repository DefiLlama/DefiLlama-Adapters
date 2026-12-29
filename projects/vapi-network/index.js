const { getLogs2 } = require('../helper/cache/getLogs')
const { staking } = require('../helper/staking')

const VAPI = '0x1eA8deB921AA6015f4938010C848140b98108Dd2'
const VAPI_STAKING = '0x845971FC0CE42A4840B05D89271595D6645928C3'
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'

const ESCROW_FACTORY_V2 = '0x3586A4C92b55a83175D911aBA9B50329319E34BD'
const BOUNTY_POOL_FACTORY_V1 = '0xD03264c27AE3900834d6C5ba85cd15C56B21452f'

const ESCROW_FACTORY_FROM_BLOCK = 61682795
const BOUNTY_POOL_FACTORY_FROM_BLOCK = 61682809

const ESCROW_CREATED = 'event EscrowCreated(address indexed escrow, address indexed poster, bytes32 indexed termsHash, bytes32 salt, uint16 feeBp)'
const POOL_CREATED = 'event PoolCreated(address indexed pool, address indexed poster, bytes32 indexed termsHash, bytes32 salt, uint16 feeBp)'

async function tvl(api) {
  const escrowLogs = await getLogs2({
    api,
    target: ESCROW_FACTORY_V2,
    eventAbi: ESCROW_CREATED,
    fromBlock: ESCROW_FACTORY_FROM_BLOCK,
  })
  const poolLogs = await getLogs2({
    api,
    target: BOUNTY_POOL_FACTORY_V1,
    eventAbi: POOL_CREATED,
    fromBlock: BOUNTY_POOL_FACTORY_FROM_BLOCK,
  })

  const owners = [
    ...escrowLogs.map((log) => log.escrow),
    ...poolLogs.map((log) => log.pool),
  ]

  return api.sumTokens({ owners, tokens: [USDC] })
}

module.exports = {
  methodology:
    'TVL is the USDC held by task and bounty escrow clones created by EscrowFactoryV2 and by reward pool clones created by BountyPoolFactoryV1 on Base. Child contracts are enumerated from the factory creation events. Staking is the vAPI balance of VapiStaking and is exported separately, so it is not included in TVL.',
  base: {
    tvl,
    staking: staking(VAPI_STAKING, VAPI),
  },
}
