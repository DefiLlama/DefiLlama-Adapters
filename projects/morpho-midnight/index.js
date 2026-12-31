const { sumTokens2 } = require('../helper/unwrapLPs')
const { getLogs2 } = require('../helper/cache/getLogs')

const config = {
  base: {
    midnight: '0xAdedD8ab6dE832766Fedf0FaC4992E5C4D3EA18A',
    fromBlock: 48286884,
    blacklistedTokens: [
        // These vaults lend their underlying into Morpho Blue and post their shares as collateral to Midnight
        '0xf6a70085b7f79fa76b04ebf7a2d7d87c3c5c04bc', // Tenor cbBTC/USDC Collateral Vault
        '0xe690a58ef52854513462745237f6a213a0d54df1', // Tenor WETH/USDC Collateral Vault
        '0xfa750dd0099eadb72d401244de73ce7b89edf90f', // Tenor cbETH/WETH Collateral Vault
    ],
    blacklistedMarketIds: [],
  },
  ethereum: {
    midnight: '0x471686c42792F93528B000beF54bC10E3aa2045f',
    fromBlock: 25798183,
    blacklistedTokens: [
      // These vaults lend their underlying into Morpho Blue and post their shares as collateral to Midnight
      '0x26c46acb48b46cc99ccb3cf6c365bdafa2556e80', // Tenor USD3/USDC Collateral Vault
      '0x09409fa71bcfd3f433571dbeec0c0a9c19b0d30e', // Tenor wsrUSD/USDC Collateral Vault
      '0xe3891d8ca7e00bc42157d9bb5797c88d9159aac6', // Tenor reUSD/USDC Collateral Vault
      '0x226ecbf4755a5f81ed721e18c3fda11f004ea9e0', // Tenor siUSD/USDC Collateral Vault
      '0x7579a75658a7a0b7d277296dfaeecf4018746091', // Tenor WETH/USDC Collateral Vault
      '0xef6955d886fce26d87753da45192ea50f59dc91c', // Tenor strUSD/USDC Collateral Vault
      '0xe1bdb88ee5dbace653ecd2123e8396bb5ba8adc5', // Tenor wstETH/WETH Collateral Vault
    ],
    blacklistedMarketIds: [],
  },
  arbitrum: {
    midnight: '0xD2bBF921881c5BeF86D6181EaEd3da7c4661ccfE',
    fromBlock: 523873663,
    blacklistedTokens: [],
    blacklistedMarketIds: [],
  },
  arc: {
    midnight: '0x208786922BE56fDE2D1Fa60e6b9eC5D723e8d7b0',
    fromBlock: 20320779,
    blacklistedTokens: [],
    blacklistedMarketIds: [],
  },
  robinhood: {
    midnight: '0x6120765Ba5336150BbdDdD0Cd9108B5bFD369632',
    fromBlock: 65366296,
    blacklistedTokens: [],
    blacklistedMarketIds: [],
  },
  tempo: {
    midnight: '0x31Ff800b0FA4AA42071d4ae9D0392e84f256D83D',
    fromBlock: 42413205,
    blacklistedTokens: [],
    blacklistedMarketIds: [],
  },
}

const marketCreatedEvent = 'event MarketCreated((uint256 chainId,address midnight,address loanToken,(address token,uint256 lltv,uint256 liquidationCursor,address oracle)[] collateralParams,uint256 maturity,uint256 rcfThreshold,address enterGate,address liquidatorGate) market,bytes32 indexed id_)'

async function getMarkets(api) {
  const { midnight, fromBlock, blacklistedMarketIds } = config[api.chain]
  const logs = await getLogs2({ api, target: midnight, eventAbi: marketCreatedEvent, fromBlock })
  const skip = new Set(blacklistedMarketIds.map(id => id.toLowerCase()))
  return logs
    .filter(log => !skip.has(log.id_.toLowerCase()))
    .map(log => ({ id: log.id_, loanToken: log.market.loanToken, collateralParams: log.market.collateralParams }))
}

async function tvl(api) {
  const { midnight, blacklistedTokens } = config[api.chain]
  const markets = await getMarkets(api)
  const tokens = markets.flatMap(m => [m.loanToken, ...m.collateralParams.map(c => c.token)])
  return sumTokens2({ api, owner: midnight, tokens, blacklistedTokens })
}

async function borrowed(api) {
  const { midnight } = config[api.chain]
  const markets = await getMarkets(api)
  const calls = markets.map(m => ({ params: [m.id] }))
  const [totalUnits, withdrawable] = await Promise.all([
    api.multiCall({ abi: 'function totalUnits(bytes32) view returns (uint128)', target: midnight, calls }),
    api.multiCall({ abi: 'function withdrawable(bytes32) view returns (uint128)', target: midnight, calls }),
  ])
  // totalUnits = outstanding debt + withdrawable (repaid, not yet withdrawn, already counted in tvl)
  markets.forEach((market, i) => api.add(market.loanToken, BigInt(totalUnits[i]) - BigInt(withdrawable[i])))
}

module.exports = {
  methodology: 'Every Midnight market is enumerated on-chain from MarketCreated events. TVL is the collateral held in the Midnight contract. Borrowed is outstanding debt, read per market as totalUnits minus withdrawable (repaid assets not yet withdrawn by lenders, which stay in the contract and are already counted in TVL).',
}

Object.keys(config).forEach(chain => {
  module.exports[chain] = { tvl, borrowed }
})
