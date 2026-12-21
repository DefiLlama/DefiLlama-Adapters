const { query } = require("../helper/chain/fuel")
const { getCache, setCache } = require("../helper/cache")
const { rigAbi } = require('./abi');

const rigContract = "0x2181f1b8e00756672515807cab7de10c70a9b472a4a9b1b6ca921435b0a1f49b";
const stFuelAssetId = { bits: "0x5505d0f58bea82a052bc51d2f67ab82e9735f0a98ca5d064ecb964b8fd30c474" };

const fuelAssetId = "0x1d5d97005e41cae2187a895fd8eab0506111e0e2f3331cd3912c15c24e3c1d82";

const CACHE_PROJECT = 'the-rig'
const CACHE_KEY = 'redemption-rate'
const MAX_RATE_AGE = 7 * 24 * 3600
// get_sanitized_price started reverting on 2026-12-21 (the dry run fails inside the contract, total_supply still answers).
// This is the rate of the last successful run that day: 375912953.28324 FUEL stored for a supply of 492342065.487888 stFUEL.
// It only seeds an empty cache, a later successful read replaces it.
const SEED_RATE = { rate: 763519877, timestamp: 1797822539 }

// FUEL per stFUEL, scaled by 1e9. Falls back to the rate of the last successful run for up to a week.
async function getRedemptionRate() {
  try {
    const rate = +(await query({ contractId: rigContract, abi: rigAbi, method: 'get_sanitized_price' }))
    if (!(rate > 0)) throw new Error('bad redemption rate: ' + rate)
    await setCache(CACHE_PROJECT, CACHE_KEY, { rate, timestamp: Math.floor(Date.now() / 1e3) })
    return rate
  } catch (e) {
    let cached = await getCache(CACHE_PROJECT, CACHE_KEY)
    if (!(cached.rate > 0)) cached = SEED_RATE
    const age = Date.now() / 1e3 - cached.timestamp
    if (age > MAX_RATE_AGE) throw e
    console.log(`the-rig: get_sanitized_price failed, using the rate of the last successful run (${(age / 3600).toFixed(1)}h old)`)
    return cached.rate
  }
}

async function tvl(api) {
  const redemptionRate = await getRedemptionRate()
  const totalSupply = await query({ contractId: rigContract, abi: rigAbi, method: 'total_supply', params: [stFuelAssetId] });

  const fuelStaked = totalSupply * redemptionRate / 1e9
  api.add(fuelAssetId, fuelStaked);
}

module.exports = {
  methodology: 'Fetches the total supply of stFuel and the redemption rate to calculate the total value of staked Fuel',
  fuel: { tvl }
}
