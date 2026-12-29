const ADDRESSES = require('../helper/coreAssets.json')
const abi = {
  "getLengths": "function getLengths() view returns (uint256, uint256)",
  "getBToken": "function getBToken(uint256 bTokenId) view returns (tuple(address bTokenAddress, address swapperAddress, address oracleAddress, uint256 decimals, int256 discount, int256 liquidity, int256 pnl, int256 cumulativePnl))",
  "v3Liquidity": "int256:liquidity"
};

// The token-address price API has no historical BUSD/USDT prices for the 2021
// BSC and Polygon pools; price these verified stablecoins through their
// CoinGecko IDs instead.
const STABLECOIN_CG_IDS = {
  [ADDRESSES.bsc.BUSD.toLowerCase()]: { id: 'binance-usd', decimals: 18 },
  [ADDRESSES.polygon.USDT.toLowerCase()]: { id: 'tether', decimals: 6 },
}

async function perpetualPool(api, pool, cgBalances) {
  const res = await api.call({ target: pool, abi: abi.getLengths, });
  const calls = []
  for (let i = 0; i < res[0]; i++)
    calls.push(i)
  const tokenData = await api.multiCall({ abi: abi.getBToken, calls, target: pool, });
  const tokens = []
  for (const { bTokenAddress } of tokenData) {
    const cg = STABLECOIN_CG_IDS[bTokenAddress.toLowerCase()]
    if (cg)
      cgBalances.push({ token: bTokenAddress, owner: pool, ...cg })
    else
      tokens.push(bTokenAddress)
  }
  if (tokens.length)
    await api.sumTokens({ owner: pool, tokens })
}

let config = {
  arbitrum: {
    futureMain: { bTokenSymbol: ADDRESSES.arbitrum.USDC, pool: "0xDE3447Eb47EcDf9B5F90E7A6960a14663916CeE8", v3: true, },
  },
  era: {
    futureMain: { bTokenSymbol: ADDRESSES.era.USDC, pool: "0x9F63A5f24625d8be7a34e15477a7d6d66e99582e", v3: true, },
  },
  polygon: {
    a: { pool: "0x4Db087225C920Bec55B2dCEAa629BDc5782623D9", },
    b: { bTokenSymbol: ADDRESSES.polygon.USDT, pool: "0xA8769A4Fb0Ca82eb474448B1683DCA3c79798B69", lite: true, },
    deriPool: { bTokenSymbol: "0x3d1d2afd191b165d140e3e8329e634665ffb0e5e", pool: "0xdDfCA16Cd80Ae3aeeb7C7ef743924Ac39A94cC9c", lite: true, },
  },
  bsc: {
    a: { pool: "0x66f501dda450C8978c4A1115D7b2A7FAa7702F05", },
    b: { bTokenSymbol: ADDRESSES.bsc.BUSD, pool: "0x574022307e60bE1f07da6Ec1cB8fE23d426e5831", lite: true, },
    everlastingOption: { bTokenSymbol: ADDRESSES.bsc.BUSD, pool: "0x08aD0E0b4458183758fC5b9b6D27c372965fB780", lite: true, },
    deriPool: { bTokenSymbol: "0xe60eaf5a997dfae83739e035b005a33afdcc6df5", pool: "0x26bE73Bdf8C113F3630e4B766cfE6F0670Aa09cF", lite: true, },
    option: { bTokenSymbol: ADDRESSES.bsc.BUSD, pool: "0x243681B8Cd79E3823fF574e07B2378B8Ab292c1E", v3: true, },
    futureMain: { bTokenSymbol: ADDRESSES.bsc.BUSD, pool: "0x4ad5cb09171275A4F4fbCf348837c63a91ffaB04", v3: true, },
    futureInno: { bTokenSymbol: ADDRESSES.bsc.BUSD, pool: "0xD2D950e338478eF7FeB092F840920B3482FcaC40", v3: true, },
  },
}

// Deri migrated its BSC and Polygon pools on 2021-11-01 (BSC block 12272690,
// Polygon block 20851527), 2021-12-03 (BSC block 13145405, Polygon block
// 22069956) and 2022-01-08 (BSC block 14181442, Polygon block 23473042).
// Select the pool set that held the protocol's balances at the requested
// timestamp so historical runs do not read the current pools.
const historicalConfig = {
  bsc: [
    {
      from: 1635757537, // 2021-11-01 09:05:37 UTC, BSC block 12272690
      before: 1638493188, // 2021-12-03 00:59:48 UTC, BSC block 13145405
      contracts: {
        a: { pool: "0x4B439ABCBc736837D0F7f7A9C5619bF8fa650e15" },
        b: { bTokenSymbol: ADDRESSES.bsc.BUSD, pool: "0xbC259DCA83b7EdD81b28BcCd1fee87d7b881785a", lite: true },
        everlastingOption: { bTokenSymbol: ADDRESSES.bsc.BUSD, pool: "0x6fEfdd54E0aA425F9B0E647d5BA6bF6d6f3F8Ab8", lite: true },
        deriPool: { bTokenSymbol: "0xe60eaf5a997dfae83739e035b005a33afdcc6df5", pool: "0x9e2f5E284BEEb2C955987eD1EbB2149494CC1e41", lite: true },
      },
    },
    {
      from: 1638493188, // 2021-12-03 00:59:48 UTC, BSC block 13145405
      before: 1641622270, // 2022-01-08 08:51:10 UTC, BSC block 14181442
      contracts: {
        a: { pool: "0x8Eab619E6A8f7E8891598cADe6546a1214385D42" },
        b: { bTokenSymbol: ADDRESSES.bsc.BUSD, pool: "0x574022307e60bE1f07da6Ec1cB8fE23d426e5831", lite: true },
        everlastingOption: { bTokenSymbol: ADDRESSES.bsc.BUSD, pool: "0x08aD0E0b4458183758fC5b9b6D27c372965fB780", lite: true },
        deriPool: { bTokenSymbol: "0xe60eaf5a997dfae83739e035b005a33afdcc6df5", pool: "0x26bE73Bdf8C113F3630e4B766cfE6F0670Aa09cF", lite: true },
      },
    },
  ],
  polygon: [
    {
      from: 1635756751, // 2021-11-01 08:52:31 UTC, Polygon block 20851527
      before: 1638493922, // 2021-12-03 01:12:02 UTC, Polygon block 22069956
      contracts: {
        a: { pool: "0x6be39f5C04C837aE3c55bF19D10EC370c52Dc0ac" },
        b: { bTokenSymbol: ADDRESSES.polygon.USDT, pool: "0x9C0033D74618BC081Aca8b5E4bf64574a8C5960E", lite: true },
        deriPool: { bTokenSymbol: "0x3d1d2afd191b165d140e3e8329e634665ffb0e5e", pool: "0x29e9dC4634bd9a8930FF07f4Fa2E1479CDF5d17F", lite: true },
      },
    },
    {
      from: 1638493922, // 2021-12-03 01:12:02 UTC, Polygon block 22069956
      before: 1641621573, // 2022-01-08 08:39:33 UTC, Polygon block 23473042
      contracts: {
        a: { pool: "0x64195d64655A97023d78a69195D3ee15B8E1Dd13" },
        b: { bTokenSymbol: ADDRESSES.polygon.USDT, pool: "0xA8769A4Fb0Ca82eb474448B1683DCA3c79798B69", lite: true },
        deriPool: { bTokenSymbol: "0x3d1d2afd191b165d140e3e8329e634665ffb0e5e", pool: "0xdDfCA16Cd80Ae3aeeb7C7ef743924Ac39A94cC9c", lite: true },
      },
    },
  ],
}

function getContracts(chain, timestamp) {
  const history = historicalConfig[chain]
  if (history && timestamp) {
    for (const { from, before, contracts } of history) {
      if (timestamp >= from && timestamp < before)
        return contracts
    }
  }
  return config[chain]
}

async function v3Pool(api, pool, bToken) {
  let liquidity = await api.call({ target: pool, abi: abi["v3Liquidity"], })
  const decimals = await api.call({ abi: 'erc20:decimals', target: bToken })
  api.add(bToken, liquidity * (10 ** (decimals - 18)))
}

Object.keys(config).forEach(chain => {
  module.exports[chain] = {
    tvl: async (api) => {
      const contracts = getContracts(chain, api.timestamp)
      const tokensAndOwners = []
      const cgBalances = []
      for (let { pool, bTokenSymbol, v3, lite } of Object.values(contracts)) {
        if (lite) {
          const cg = STABLECOIN_CG_IDS[bTokenSymbol.toLowerCase()]
          if (cg)
            cgBalances.push({ token: bTokenSymbol, owner: pool, ...cg })
          else
            tokensAndOwners.push([bTokenSymbol, pool]);
        }
        else if (v3)
          await v3Pool(api, pool, bTokenSymbol)
        else
          await perpetualPool(api, pool, cgBalances)
      }
      if (cgBalances.length) {
        const balances = await api.multiCall({
          abi: 'erc20:balanceOf',
          calls: cgBalances.map(({ token, owner }) => ({ target: token, params: [owner] })),
        })
        cgBalances.forEach(({ id, decimals }, i) => {
          api.addCGToken(id, Number(balances[i]) / 10 ** decimals)
        })
      }
      return api.sumTokens({ tokensAndOwners });
    }
  }
})
