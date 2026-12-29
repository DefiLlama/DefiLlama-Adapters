const ADDRESSES = require('../helper/coreAssets.json')
const { getLogs2 } = require('../helper/cache/getLogs')

const CANTORFI = '0x07a49526f2Bac012d80E4659D1c4640Fac49e7c5'
const CLIENT_VAULT_FACTORY = '0xdE874D767De374437AD48Bc135391362E0aBA188'
const LISTING_CUSTODY = '0xAaf9495290A0E9EF6f720AA395f3E92e36D88d6a'
const PREDICTION_MARKETS = '0xe8D0b227E69db349E38dEF597Bcb01Bd68C0167D'
const FROM_BLOCK = 70486643

// Wagers, prediction markets, bonds and trades settled in USDC by the applications built on CantorFi
const USDC_ESCROWS = [
  '0x93e219D928D90cCC473a733De6819eE81d762Fe2',
  '0xb319C0D29FaDD360d25d9Ae9B5769fcfA08BBB30',
  PREDICTION_MARKETS,
  '0x506280AA9AF7BC750c3561262d65bD62A617Bc3C',
  '0xf48dE6812D793eB0b33d55B64E056818D92A1424',
]

// Raise vaults operated by Sjothr are counted in the Sjothr listing
const SJOTHR = '0x385480900e7C1D7DD6F83E0831E43B4AB0E3f647'

async function getLendingVaults(api) {
  const list = (target) => api.fetchList({ target, lengthAbi: 'uint256:vaultCount', itemAbi: 'function getVaultAddress(uint256) view returns (address)' })
  const vaults = [...await list(CANTORFI), ...await list(CLIENT_VAULT_FACTORY)]
  const tokens = await api.multiCall({ abi: 'address:token', calls: vaults })
  return { vaults, tokens }
}

async function getListedTokenVaults(api) {
  const logs = await getLogs2({ api, target: LISTING_CUSTODY, fromBlock: FROM_BLOCK, eventAbi: 'event VaultOpened(address indexed token, address indexed vault, uint256 valuation)' })
  return logs.map(({ vault }) => vault)
}

// The protocol fee of each entry stays in the prediction market escrow until the market is settled
async function getOpenMarketFees(api) {
  const markets = await getLogs2({ api, target: PREDICTION_MARKETS, fromBlock: FROM_BLOCK, eventAbi: 'event MarketCreated(bytes32 indexed questionId, bytes32 indexed appId, address indexed operator, uint8 outcomeCount, uint64 deadline)' })
  const questions = markets.map(({ questionId }) => questionId)
  const states = await api.multiCall({ target: PREDICTION_MARKETS, abi: 'function getMarket(bytes32) view returns ((bytes32 appId, address operator, uint256 totalPot, uint64 deadline, uint8 outcomeCount, bool exists, bool frozen, bool resolved, bool voided, uint8 winningOutcome))', calls: questions })
  const open = questions.filter((_, i) => !states[i].resolved)
  const fees = await api.multiCall({ target: PREDICTION_MARKETS, abi: 'function accruedEntryFees(bytes32) view returns (uint256 appFee, uint256 protocolFee)', calls: open })
  return fees.map(({ protocolFee }) => protocolFee)
}

async function tvl(api) {
  const USDC = ADDRESSES.base.USDC
  const { vaults, tokens } = await getLendingVaults(api)
  const listed = await getListedTokenVaults(api)
  const launches = await getLogs2({ api, target: CANTORFI, fromBlock: FROM_BLOCK, eventAbi: 'event LaunchCreated(bytes32 indexed launchId, bytes32 indexed appId, address indexed creator, address token, address curve, address vesting)' })
  const raises = await api.fetchList({ target: CANTORFI, lengthAbi: 'uint256:raiseVaultCount', itemAbi: 'function raiseVaultAt(uint256) view returns (address)' })
  const operators = await api.multiCall({ abi: 'address:operator', calls: raises })
  const raiseVaults = raises.filter((_, i) => operators[i].toLowerCase() !== SJOTHR.toLowerCase())
  const raiseTokens = await api.multiCall({ abi: 'address:capitalToken', calls: raiseVaults })

  const tokensAndOwners = [
    ...vaults.map((vault, i) => [tokens[i], vault]),
    ...raiseVaults.map((vault, i) => [raiseTokens[i], vault]),
    ...[...listed, ...launches.map(({ curve }) => curve), ...USDC_ESCROWS].map((owner) => [USDC, owner]),
  ]
  await api.sumTokens({ tokensAndOwners })
  const openMarketFees = await getOpenMarketFees(api)
  openMarketFees.forEach((fee) => api.add(USDC, -BigInt(fee)))
}

async function borrowed(api) {
  const { vaults, tokens } = await getLendingVaults(api)
  const states = await api.multiCall({ abi: 'function vaultState() view returns (uint256 totalSupplied, uint256 totalBorrowed, uint256 availableLiquidity, uint256 utilizationRate, uint256 totalInterestCollected, uint256 lastInterestUpdate, uint256 totalBadDebt)', calls: vaults })
  api.add(tokens, states.map(({ totalBorrowed }) => totalBorrowed))
}

module.exports = {
  methodology: 'TVL is the balance of the tokens held by CantorFi contracts on Base: the lending vaults of CantorFi and of the applications built on it (deposits that are not borrowed), the USDC vaults that lend against listed tokens, the USDC of bonding curves and raises, and the USDC held in escrow for wagers, prediction markets, bonds and trades. Raises opened through Sjothr are counted in the Sjothr listing. Protocol fees are not counted. Borrowed is the debt outstanding in the lending vaults.',
  start: '2026-12-25',
  base: { tvl, borrowed },
}
