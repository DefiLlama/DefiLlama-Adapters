const ADDRESSES = require('../helper/coreAssets.json')

const ETH = ADDRESSES.null
const RPL = '0xd33526068d116ce69f19a9ee46f0bd304f21a51f'
const ROCKET_VAULT = '0x3bDC69C4E5e13E52A65f5583c23EFB9636b469d6'
const TRUSTED_NODE_MANAGER = '0xb8e783882b11Ff4f6Cef3C501EA0f4b960152cc9'

// Rocket Pool switched its active contracts twice: Houston (block 21,060,412) and Saturn
// (RocketStorage switched at block 24,479,994). Historical blocks need the contracts that
// were active then.
const MINIPOOL_MANAGER_FIRST_BLOCK = 13535419 // legacy RocketMinipoolManager deployment (2021-11-02)
const HOUSTON_FIRST_BLOCK = 21060412
const SATURN_FIRST_BLOCK = 24479994

const legacyContracts = {
  rocketMinipoolManager: '0x6293B8abC1F36aFB22406Be5f96D893072A8cF3a',
}

// Rocket Pool Houston contract addresses
const houstonContracts = {
  rocketNodeManager: '0x2b52479F6ea009907e46fc43e91064D1b92Fdc86',
  rocketNodeStaking: '0xF18Dc176C10Ff6D8b5A17974126D43301F8EEB95',
}

// Rocket Pool Saturn contract addresses (resolved from RocketStorage 0x1d8f8f00cfa6758d7bE78336684788Fb0ee0Fa46)
const contracts = {
  rocketTokenRETH:       ADDRESSES.ethereum.RETH,
  rocketDepositPool:     '0xCE15294273CFb9D9b628F4D61636623decDF4fdC',
  rocketMinipoolManager: '0xe54B8C641fd96dE5D6747f47C19964c6b824D62C',
  rocketNodeManager:     '0xcf2d76A7499d3acB5A22ce83c027651e8d76e250',
  rocketMegapoolFactory: '0xD5bffeaa9f373B9C367132772FAA0b88e3F0E38b',
  rocketNodeStaking:     '0xedFc7DCaE43fF954577a2875a9D805874490eE3E',
}

const abi = {
  depositPoolGetBalance:   'function getBalance() view returns (uint256)',
  getStakingMinipoolCount: 'function getStakingMinipoolCount() view returns (uint256)',
  getTotalStakedRPL:       'function getTotalStakedRPL() view returns (uint256)',
  getNodeCount:            'function getNodeCount() view returns (uint256)',
  getNodeAt:               'function getNodeAt(uint256) view returns (address)',
  getNodeAddresses:        'function getNodeAddresses(uint256 _offset, uint256 _limit) view returns (address[])',
  getNodeDetails:          'function getNodeDetails(address _nodeAddress) view returns ((bool exists, uint256 registrationTime, string timezoneLocation, bool feeDistributorInitialised, address feeDistributorAddress, uint256 rewardNetwork, uint256 rplStake, uint256 effectiveRPLStake, uint256 minimumRPLStake, uint256 maximumRPLStake, uint256 ethMatched, uint256 ethMatchedLimit, uint256 minipoolCount, uint256 balanceETH, uint256 balanceRETH, uint256 balanceRPL, uint256 balanceOldRPL, uint256 depositCreditBalance, uint256 distributorBalanceUserETH, uint256 distributorBalanceNodeETH, address withdrawalAddress, address pendingWithdrawalAddress, bool smoothingPoolRegistrationState, uint256 smoothingPoolRegistrationChanged, address nodeAddress))',
  getNodeETHProvided:      'function getNodeETHProvided(address _nodeAddress) view returns (uint256)',
  getMinipoolCountPerStatus: 'function getMinipoolCountPerStatus(uint256 offset, uint256 limit) view returns (uint256 initialisedCount, uint256 prelaunchCount, uint256 stakingCount, uint256 withdrawableCount, uint256 dissolvedCount)',
  vaultBalanceOf:          'function balanceOf(string _networkContractName) view returns (uint256)',
  getMemberCount:          'function getMemberCount() view returns (uint256)',
  getMemberAt:             'function getMemberAt(uint256 _index) view returns (address)',
  getMemberRPLBondAmount:  'function getMemberRPLBondAmount(address _nodeAddress) view returns (uint256)',
  getMegapoolDeployed:     'function getMegapoolDeployed(address) view returns (bool)',
  getExpectedAddress:      'function getExpectedAddress(address) view returns (address)',
  getActiveValidatorCount: 'function getActiveValidatorCount() view returns (uint32)',
  getUserQueuedCapital:    'function getUserQueuedCapital() view returns (uint256)',
  getNodeQueuedBond:       'function getNodeQueuedBond() view returns (uint256)',
}

// Legacy blocks (before Houston): idle ETH in the deposit pool and rETH reserve plus staked ETH
// in the legacy minipools (16 ETH per unmatched minipool, 32 ETH per matched/staking/withdrawable one).
const legacyTvl = async (api, block) => {
  let ethTvl = BigInt(await api.call({ target: ROCKET_VAULT, abi: abi.vaultBalanceOf, params: ['rocketDepositPool'] }))
  ethTvl += BigInt(await api.call({ target: ROCKET_VAULT, abi: abi.vaultBalanceOf, params: ['rocketTokenRETH'] }))

  if (block >= MINIPOOL_MANAGER_FIRST_BLOCK) {
    const counts = [0n, 0n, 0n, 0n, 0n]
    const limit = 400
    let offset = 0
    while (true) {
      const page = await api.call({
        target: legacyContracts.rocketMinipoolManager,
        abi: abi.getMinipoolCountPerStatus,
        params: [offset, limit],
      })
      let pageTotal = 0n
      for (let i = 0; i < counts.length; i++) {
        const count = BigInt(page[i])
        counts[i] += count
        pageTotal += count
      }
      if (pageTotal < BigInt(limit)) break
      offset += limit
    }
    const ethInMinipools = counts[0] * 16n + (counts[1] + counts[2] + counts[3]) * 32n
    ethTvl += ethInMinipools * 10n ** 18n
  }
  api.add(ETH, ethTvl)
}

// Houston blocks: ETH matched to nodes, node operator ETH and the deposit pool.
const houstonTvl = async (api) => {
  const nodeCount = await api.call({ target: houstonContracts.rocketNodeManager, abi: abi.getNodeCount })
  const addresses = await api.call({ target: houstonContracts.rocketNodeManager, abi: abi.getNodeAddresses, params: [0, nodeCount] })
  const batchSize = 100
  let ethTvl = 0n
  for (let i = 0; i < addresses.length; i += batchSize) {
    const batch = addresses.slice(i, i + batchSize)
    const details = await api.multiCall({ calls: batch.map((address) => ({ target: houstonContracts.rocketNodeManager, params: [address] })), abi: abi.getNodeDetails, permitFailure: true })
    const ethProvided = await api.multiCall({ calls: batch.map((address) => ({ target: houstonContracts.rocketNodeStaking, params: [address] })), abi: abi.getNodeETHProvided, permitFailure: true })
    for (let j = 0; j < batch.length; j++) {
      if (!details[j]?.exists) continue
      ethTvl += BigInt(details[j].ethMatched) + BigInt(ethProvided[j] || 0)
    }
  }
  api.add(ETH, ethTvl)
  const depositPoolBalance = await api.call({ target: ROCKET_VAULT, abi: abi.vaultBalanceOf, params: ['rocketDepositPool'] })
  api.add(ETH, depositPoolBalance)
}

// Idle ETH: rETH withdrawal reserve + deposit pool awaiting staking
const addIdleEth = async (api) => {
  await api.sumTokens({ tokens: [ETH], owners: [contracts.rocketTokenRETH] })
  const depositPoolBal = await api.call({ target: contracts.rocketDepositPool, abi: abi.depositPoolGetBalance })
  api.add(ETH, depositPoolBal)
}

// Staked ETH in legacy minipools (32 ETH each)
const addLegacyMinipoolEth = async (api) => {
  const count = await api.call({ target: contracts.rocketMinipoolManager, abi: abi.getStakingMinipoolCount })
  api.add(ETH, Number(count) * 32 * 1e18)
}

// Staked ETH in megapools
const addMegapoolEth = async (api) => {
  const nodes = await api.fetchList({ target: contracts.rocketNodeManager, lengthAbi: abi.getNodeCount, itemAbi: abi.getNodeAt })
  const deployed = await api.multiCall({ target: contracts.rocketMegapoolFactory, abi: abi.getMegapoolDeployed, calls: nodes.map(n => ({ params: [n] })) })
  const deployedNodes = nodes.filter((_, i) => deployed[i])
  if (deployedNodes.length === 0) return

  const megapools = await api.multiCall({ target: contracts.rocketMegapoolFactory, abi: abi.getExpectedAddress, calls: deployedNodes.map(n => ({ params: [n] })) })
  
  const [activeCounts, userQueued, nodeQueued] = await Promise.all([
    api.multiCall({ calls: megapools, abi: abi.getActiveValidatorCount }),
    api.multiCall({ calls: megapools, abi: abi.getUserQueuedCapital }),
    api.multiCall({ calls: megapools, abi: abi.getNodeQueuedBond }),
  ])

  megapools.forEach((_, i) => {
    const staked = Number(activeCounts[i]) * 32 * 1e18 - Number(userQueued[i]) - Number(nodeQueued[i])
    if (staked > 0) api.add(ETH, staked)
  })
}

const saturnTvl = async (api) => {
  await addIdleEth(api)
  await addLegacyMinipoolEth(api)
  await addMegapoolEth(api)
}

const tvl = async (api) => {
  const block = await api.getBlock()
  if (block >= SATURN_FIRST_BLOCK) return saturnTvl(api)
  if (block >= HOUSTON_FIRST_BLOCK) return houstonTvl(api)
  return legacyTvl(api, block)
}

const staking = async (api) => {
  const block = await api.getBlock()
  if (block >= SATURN_FIRST_BLOCK) {
    const totalRPL = await api.call({ target: contracts.rocketNodeStaking, abi: abi.getTotalStakedRPL })
    api.add(RPL, totalRPL)
    return
  }
  const trustedNodes = await api.fetchList({ target: TRUSTED_NODE_MANAGER, lengthAbi: abi.getMemberCount, itemAbi: abi.getMemberAt })
  api.add(RPL, await api.multiCall({ calls: trustedNodes.map((node) => ({ target: TRUSTED_NODE_MANAGER, params: [node] })), abi: abi.getMemberRPLBondAmount }))
  return api.sumTokens({ owner: ROCKET_VAULT, tokens: [RPL] })
}

module.exports = {
  start: 1633046400,
  methodology: 'TVL = idle ETH (rETH reserve + deposit pool) + staked ETH',
  ethereum: { tvl, staking },
}
