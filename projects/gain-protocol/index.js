const protocol = '0xA884EA17aa5E74888253cC1E9F402Ac814F8bf29'
const usdt = '0x55d398326f99059fF775485246999027B3197955'

async function tvl(api) {
  const [, availablePoolLiquidity, , activePrincipal] = await api.call({
    target: protocol,
    abi: 'function getProtocolHealth() view returns (uint256 rawPoolBalance, uint256 availablePoolLiquidity, uint256 reservedEscrow, uint256 activePrincipal)',
  })
  const available = BigInt(availablePoolLiquidity)
  const active = BigInt(activePrincipal)
  api.add(usdt, (available < active ? available : active).toString())
}

module.exports = {
  methodology: 'TVL tracks live USDT deposits (totalActivePrincipal) staked across active fixed-term positions in the Gain Protocol smart contract on BNB Smart Chain, capped by available pool liquidity (getProtocolHealth) so unbacked reserves are excluded.',
  bsc: { start: '2026-12-15', tvl },
}
