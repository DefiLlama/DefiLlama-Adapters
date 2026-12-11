const { getTokenSupplies } = require('../helper/solana')

const USDtb = "0xc139190f447e929f090edeb554d95abb8b18ac1c"
const USDtb_SOLANA = "8yXrtJ54jZtE84xEBzTESKuegjcAkAuDrdAhRd8i8n3T"

module.exports = {
    doublecounted: true,
    timetravel: false, // getTokenSupplies reads only the current Solana supply
    methodology: "TVL is the USDtb supply: totalSupply on Ethereum plus the mint supply on Solana. Ethena USDe also counts the USDtb held in its Ethereum reserve wallets.",
    ethereum: {
        tvl: async (api) => {
            const supply = await api.call({ abi: 'erc20:totalSupply', target: USDtb })
            api.add(USDtb, supply)
        },
    },
    solana: {
        tvl: async (api) => {
            await getTokenSupplies([USDtb_SOLANA], { api })
        },
    },
}
