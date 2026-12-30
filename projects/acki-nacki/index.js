const { getAccumulatorState, getRedeemableUsdc } = require('../helper/chain/ackinacki')

async function tvl(api) {
  const { storage } = await getAccumulatorState()
  const redeemableUsdc = getRedeemableUsdc(storage)
  api.addCGToken('usd-coin', redeemableUsdc)
}

module.exports = {
  timetravel: false,
  methodology: 'TVL is the redeemable eccUSDC reserve tracked by `ShellAccumulatorRootUSDC`, the USDC accumulator root contract used by NACKL Exchange. It equals `_usdcBalance` minus `owedUsdcTotal()`, calculated from `_owedCount1`, `_owedCount10`, `_owedCount100` and `_owedCount1000`.',
  ackinacki: { tvl },
}
