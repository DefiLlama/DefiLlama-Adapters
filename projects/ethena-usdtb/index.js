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
            const supplies = await getTokenSupplies([USDtb_SOLANA], { api })
            // the helper skips a mint it cannot read; fail the run instead of reporting no Solana supply
            if (supplies[USDtb_SOLANA] === undefined) throw new Error(`No supply returned for USDtb mint ${USDtb_SOLANA}`)
        },
    },
}
