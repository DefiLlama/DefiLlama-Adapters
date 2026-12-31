const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokens2 } = require('../helper/unwrapLPs')

// Aave v4 main Spoke. Supply is not an ERC-20, so it is read from the Spoke.
const SPOKE = '0x94e7A5dCbE816e498b89aB752661904E2F56c485'
const suppliedAbi = 'function getUserSuppliedAssets(uint256 reserveId, address user) view returns (uint256)'

// Collateral stays on Ethereum for every product. Base and Robinhood Chain hold
// LayerZero OFTs of the same tokens, so their balances are the same backing.
// previousBacking is the v1 contract, kept so leftover underlying or aTokens still count.
const products = {
  ethereum: [
    {
      wrap: '0xBfaE8C8500cD35B652373a3Ad5BaA0D604A05a29', // T+
      backing: '0xeA667A15298A0444596E6cc47Fb83f4cf4A8c29F',
      previousBacking: '0xBb32471973caD2f6317a7f366628A90e0A94a03f',
      underlying: ADDRESSES.ethereum.USDT,
      aToken: '0x23878914EFE38d27C4D67Ab83ed1b93A74D4086a', // aEthUSDT
      reserveId: 8,
    },
    {
      wrap: '0xB17EE7D061e076ff1aD6bd2141888CFb39C0Ccdc', // C+
      backing: '0xb8EA72da327dD398c4D0B050562A93539730C79C',
      previousBacking: '0xeF2a40901a9A985eb028a0B927b427dA9BAD2aCa',
      underlying: ADDRESSES.ethereum.USDC,
      aToken: '0x98C23E9d8f34FEFb1B7BD6a91B7FF122F4e16F5c', // aEthUSDC
      reserveId: 7,
    },
    {
      wrap: '0xD4E1CAF200b29585aADc9AF39c16D57C8c82EbF1', // G+
      backing: '0x3D406208c192Aeda4542a74dbFd2A99dDddD654a',
      previousBacking: '0x51366973e57c3fec58319812e9d148dE4F772f37',
      underlying: ADDRESSES.ethereum.USDG,
      aToken: '0x7c0477d085ECb607CF8429f3eC91Ae5E1e460F4F', // aEthUSDG
      reserveId: 11,
    },
  ],
}

function holders(product) {
  return [product.wrap, product.backing, product.previousBacking]
}

async function tvl(api) {
  const chainProducts = products[api.chain]
  const tokensAndOwners = []
  const aTokenCalls = []

  for (const product of chainProducts) {
    for (const owner of holders(product)) {
      tokensAndOwners.push([product.underlying, owner])
      aTokenCalls.push({ target: product.aToken, params: [owner], underlying: product.underlying })
    }
  }

  await sumTokens2({ api, tokensAndOwners })

  // aTokens are 1:1 with the underlying. Count them as that underlying so a leftover
  // aToken balance is included even when the listing no longer prices the aToken.
  const aBalances = await api.multiCall({
    abi: 'erc20:balanceOf',
    calls: aTokenCalls.map(({ target, params }) => ({ target, params })),
  })
  aTokenCalls.forEach((call, i) => api.add(call.underlying, aBalances[i]))

  const supplied = await api.multiCall({
    abi: suppliedAbi,
    calls: chainProducts.map((product) => ({ target: SPOKE, params: [product.reserveId, product.backing] })),
  })
  chainProducts.forEach((product, i) => api.add(product.underlying, supplied[i]))
}

module.exports = {
  doublecounted: true,
  methodology: 'TVL is the collateral backing every Overlayer product: T+ (USDT), C+ (USDC) and G+ (USDG). For each product it adds underlying held by the wrap, underlying held by the current and previous backing contracts, any Aave aToken those contracts still hold, and the current backing position on Aave v4 (Spoke getUserSuppliedAssets). Minted tokens on Base and Robinhood Chain are claims on this same Ethereum collateral and are not added again. Staked vault shares and farm deposits are claims on it too. The supplied collateral is already in Aave TVL, so this adapter is doublecounted.',
  ethereum: { tvl },
}
