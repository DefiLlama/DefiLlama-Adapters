const { queryContract, getDenomBalance } = require('../helper/chain/cosmos.js');

// node test.js projects/figure-markets-democratized-prime/index.js

const chain = 'provenance'

const demoPrimeContracts = [
    "pb1gqw3m5ftuu0hdcj646ppgmrp7ual3kkjj2wq6usqsfe0ntfmsc7s8fh70c", // AUTO
    "pb1lgdznp6dyljdq40xvcknkzcgelh2es0udwnx9rzn7c5q55435l3sx6v5a6", // Home Equity
    "pb10n4myppf5kwdzdquhfaf822eaavekejk08afj8wwx2vw4jszcwls82t2kx", // SMB
    "pb1msvy4f0vcdm9kx4x56lrk5ctlnh88ag84k4ggskywzwvf2nzlmtqnm5ged", // CBL
]

const getState = (pool) => queryContract({ contract: pool, chain, data: { get_state: {} } })

const queryPrices = (oracle, assets) => queryContract({ contract: oracle, chain, data: { get_prices_by_asset: { assets } } })

// The oracle rejects the whole query when one asset has no price, so a failed query is asked again asset by asset.
async function askOracle(oracle, assets) {
    try {
        return await queryPrices(oracle, assets)
    } catch {
        const replies = await Promise.all(assets.map(asset => queryPrices(oracle, [asset]).catch(e => {
            if (!/not found/.test(e.message)) throw e
            return {}
        })))
        return Object.assign({}, ...replies)
    }
}

async function getPrices(oracle, assets) {
    const prices = await askOracle(oracle, assets)
    const expired = Object.keys(prices).filter(asset => prices[asset].expiration_epoch_seconds < Date.now() / 1e3)
    if (expired.length) throw new Error(`oracle ${oracle} has expired prices for ${expired.join(', ')}`)
    return prices
}

async function poolTvl(api, pool) {
    const { contract, total_collateral_held: held } = await getState(pool)
    if (!Array.isArray(held)) throw new Error(`pool ${pool} has no total_collateral_held list`)
    const lendingDenom = contract.ld.n
    api.add(lendingDenom, await getDenomBalance({ chain, denom: lendingDenom, owner: pool }))
    if (!held.length) return

    const prices = await getPrices(contract.poa, held.map(({ asset_id }) => asset_id))
    for (const { asset_id, amount } of held) {
        const price = prices[asset_id]
        const terms = contract.sca.find(({ id }) => id === asset_id)
        if (!price || !terms) {
            console.log(`figure-markets-democratized-prime: ${asset_id} in pool ${pool} has no oracle price or no collateral terms, left out of TVL`)
            continue
        }
        // price_usd is per base unit of the denom; `h` is the pool's collateral haircut, and a null h means none
        api.addUSDValue(Number(amount) * Number(price.price_usd) * Number(terms.h ?? 1))
    }
}

async function poolBorrowed(api, pool) {
    const { contract, reserve } = await getState(pool)
    api.add(contract.ld.n, Math.trunc(reserve.total_borrow))
}

const eachPool = (read) => async (api) => {
    await Promise.all(demoPrimeContracts.map(pool => read(api, pool)))
}

module.exports = {
    timetravel: false,
    doublecounted: true,
    misrepresentedTokens: true,
    methodology: "TVL is the YLDS held by the four Democratized Prime pools plus the loan tokens pledged into them, valued at the pools' own oracle price after each pool's collateral haircut. Borrowed is the YLDS lent out of the pools.",
    provenance: {
        tvl: eachPool(poolTvl),
        borrowed: eachPool(poolBorrowed),
    }
}
