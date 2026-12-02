// Looputo loop pools on Ethereum (add new pools here, e.g. the Phase 2 stablecoin market)
// fromBlock: first block at which the pool exists, so historical runs skip pools that were not deployed yet
const pools = [
  { pool: '0x2FCd772c6d9121075FC9c408E989aF7cEAfb00A6', fromBlock: 25994771 }, // Aave V3 wstETH/WETH auto-loop
  { pool: '0xc35A81aAa8CeCAa64C0015743205Fa3fa3A57935', fromBlock: 26518664 }, // Aave V3 weETH/WETH auto-loop
]

async function tvl(api) {
  const block = await api.getBlock()
  const calls = pools.filter(({ fromBlock }) => block >= fromBlock).map(({ pool }) => pool)
  if (!calls.length) return

  // poolNetEquity() is the pool's Aave V3 collateral minus its WETH debt, denominated in the debt token (WETH)
  const [debtTokens, equity] = await Promise.all([
    api.multiCall({ abi: 'address:DEBT_TOKEN', calls }),
    api.multiCall({ abi: 'uint256:poolNetEquity', calls }),
  ])
  api.add(debtTokens, equity)
}

module.exports = {
  methodology:
    'TVL is the net equity of all Looputo loop pools: the collateral (wstETH, weETH) each pool supplies to Aave V3 minus the WETH it borrows from Aave V3, read from each pool\'s poolNetEquity(). Borrowed funds are not counted. Assets are deposited in Aave V3, so this TVL is marked as double counted.',
  doublecounted: true,
  start: '2026-09-17',
  ethereum: { tvl },
}
