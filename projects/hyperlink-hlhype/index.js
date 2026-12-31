const STAKING_VAULT_MANAGER = '0xC445ba9b8E27e083889Ee4ac2ed3415E4BC675f6'

async function tvl(api) {
  const hype = await api.call({ target: STAKING_VAULT_MANAGER, abi: 'uint256:totalBalance' })
  api.addGasToken(hype)
}

module.exports = {
  // totalBalance() reads HyperCore precompiles, which return current state for past blocks
  timetravel: false,
  methodology: 'Counts the HYPE backing hlHYPE: HYPE staked on HyperCore plus HYPE held by the vault, minus HYPE set aside for processed withdrawals.',
  hyperliquid: { tvl },
}
