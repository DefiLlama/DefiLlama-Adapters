const { getLogs2 } = require('../helper/cache/getLogs')

// Looputo Factory: creates every loop pool (Aave V3 wstETH/WETH, weETH/WETH, and future markets)
const FACTORY = '0x6A8caB99aA2441c8D54241C402b3903F3653959b'
const fromBlock = 25994771 // first pool created

async function tvl(api) {
  const pools = await getLogs2({ api, factory: FACTORY, eventAbi: 'event LoopPoolCreated(address indexed loopPool)', fromBlock, transform: i => i.loopPool })
  if (!pools.length) return

  const [collTokens, debtTokens, aTokens, vTokens] = await Promise.all([
    api.multiCall({ abi: 'address:COLL_TOKEN', calls: pools }),
    api.multiCall({ abi: 'address:DEBT_TOKEN', calls: pools }),
    api.multiCall({ abi: 'address:ATOKEN', calls: pools }),
    api.multiCall({ abi: 'address:VTOKEN', calls: pools }),
  ])

  // aToken and variable debt token balances are denominated in the underlying asset
  const [collBals, debtBals] = await Promise.all([
    api.multiCall({ abi: 'erc20:balanceOf', calls: aTokens.map((target, i) => ({ target, params: [pools[i]] })) }),
    api.multiCall({ abi: 'erc20:balanceOf', calls: vTokens.map((target, i) => ({ target, params: [pools[i]] })) }),
  ])

  // Net equity = collateral supplied to Aave V3 minus the debt borrowed from Aave V3
  pools.forEach((_, i) => {
    api.add(collTokens[i], collBals[i])
    api.add(debtTokens[i], -BigInt(debtBals[i]))
  })
}

module.exports = {
  methodology:
    'TVL is the net equity of all Looputo loop pools (discovered from the Looputo Factory): the collateral (wstETH, weETH) each pool supplies to Aave V3 minus the WETH it borrows from Aave V3, both read from Aave V3 aToken and variable debt token balances. Borrowed funds are not counted. Assets are deposited in Aave V3, so this TVL is marked as double counted.',
  doublecounted: true,
  start: '2026-09-17',
  ethereum: { tvl },
}
