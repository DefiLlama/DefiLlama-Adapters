const avUSD = "0x24dE8771bC5DdB3362Db529Fc3358F2df3A0E346"

module.exports = {
    methodology: "avUSD is minted and redeemed 1:1 against USDC on Avalanche. TVL is avUSD's totalSupply on Avalanche. avUSD on other chains is bridged through a CCIP lock-and-release pool on Avalanche, so the Avalanche supply already includes it. avUSD's collateral is deployed into lending markets DefiLlama tracks (Aave, Morpho, Curvance), so it is marked doublecounted.",
    doublecounted: true,
    avax: {
        tvl: async (api) => {
            const supply = await api.call({ abi: 'erc20:totalSupply', target: avUSD })
            api.add(avUSD, supply)
        },
    }
}