const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokens2 } = require('../helper/unwrapLPs')

// operatorAddress in https://openapi.usdd.io/api/v1/smart-allocator/detail-overview
const operators = [
  '0xD00e0079B8CAB524F3fa20EA879a7736E512a5Fc',
  '0x7a33e07FAF9EFDd97E538C31D4b655c0D993Bc2F',
]

const config = {
  ethereum: {
    usdsFarm: '0x173e314C7635B45322cd8Cb14f44b312e079F3af', // balanceOf is the USDS staked for SPK rewards
    tokens: [
      { target: ADDRESSES.ethereum.USDT },
      { target: ADDRESSES.ethereum.USDC },
      { target: ADDRESSES.ethereum.USDS },
      { target: ADDRESSES.ethereum.sUSDS },
      { target: '0x98C23E9d8f34FEFb1B7BD6a91B7FF122F4e16F5c' }, // aEthUSDC
      { target: '0x23878914EFE38d27C4D67Ab83ed1b93A74D4086a' }, // aEthUSDT
      { target: '0xBc65ad17c5C0a2A4D159fa5a503f4992c7B545FE' }, // sUSDC
      { target: '0x28B3a8fb53B741A8Fd78c0fb9A6B2393d896a43d', fromBlock: 23484422 }, // spUSDC
      { target: '0xe2e7a17dFf93280dec073C995595155283e3C372', fromBlock: 23484439 }, // spUSDT
      { target: '0xBEEF01735c132Ada46AA9aA4c54623cAA92A64CB' }, // steakUSDC
      { target: '0xbEef047a543E45807105E51A8BBEFCc5950fcfBa' }, // steakUSDT
      { target: '0xdd0f28e19C1780eb6396170735D45153D261490d' }, // gtUSDC
      { target: '0x23f5E9c35820f4baB695Ac1F19c203cC3f8e1e11', fromBlock: 24568955 }, // skyMoneyUsdtSavings
    ],
  },
  plasma: {
    startTimestamp: 1758758400, // 2025-09-25
    tokens: [
      { target: ADDRESSES.plasma.USDT0 },
      { target: '0x5D72a9d9A9510Cd8cBdBA12aC62593A58930a948' }, // aPlaUSDT0
    ],
  },
}

async function tvl(api) {
  const { startTimestamp, usdsFarm, tokens } = config[api.chain]
  if (startTimestamp && api.timestamp < startTimestamp) return

  const block = await api.getBlock()
  const deployedTokens = tokens.filter(({ fromBlock = 0 }) => block >= fromBlock).map(({ target }) => target)

  if (usdsFarm) {
    const staked = await api.multiCall({ abi: 'erc20:balanceOf', target: usdsFarm, calls: operators })
    api.add(ADDRESSES.ethereum.USDS, staked)
  }

  return sumTokens2({ api, owners: operators, tokens: deployedTokens })
}

module.exports = {
  doublecounted: true,
  methodology: 'Counts the stablecoin reserve invested by the USDD Smart Allocator on Ethereum and Plasma: the USDT, USDC and USDS held by its two operator wallets and their deposits in Aave, Spark, Sky and Morpho. The USDT it supplies to JustLend on Tron is not counted.',
  start: '2025-06-22',
  ethereum: { tvl },
  plasma: { tvl },
}
