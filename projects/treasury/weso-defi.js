const { queryV1Beta1V2, getBalance2 } = require('../helper/chain/cosmos')

// WESO DeFi treasury: the bonding-curve validator multisig on Terra Classic.
// Holds the LUNC that is delegated to validators as collateral behind the $WESO / $reBASE bonding curves,
// plus liquid LUNC and USTC. Native-token staking is not protocol TVL on DefiLlama, so it is tracked here
// as treasury, not in projects/weso-defi.
const TREASURY = 'terra17x9tpp4ngn7hywnaleeqwjszyzws7hpy8tx0w35swyevuf9g4c9ssl7tml'

async function tvl(api) {
    // Bonded (delegated) LUNC
    const delegations = await queryV1Beta1V2({
        api,
        url: `staking/v1beta1/delegations/${TREASURY}`,
        dataKey: 'delegation_responses',
    })
    delegations.forEach(({ balance }) => api.add(balance.denom, balance.amount))

    // LUNC still in the 21-day unbonding queue is still owned by the treasury
    const unbondings = await queryV1Beta1V2({
        api,
        url: `staking/v1beta1/delegators/${TREASURY}/unbonding_delegations`,
        dataKey: 'unbonding_responses',
    })
    unbondings.forEach(({ entries = [] }) => entries.forEach(({ balance }) => api.add('uluna', balance)))

    // Liquid LUNC and USTC only (the other native denoms on the account are not counted)
    await getBalance2({ owner: TREASURY, chain: 'terra', tokens: ['uluna', 'uusd'], api })
}

module.exports = {
  methodology: 'Treasury of the WESO DeFi bonding-curve validator multisig (terra17x9tpp4ngn7hywnaleeqwjszyzws7hpy8tx0w35swyevuf9g4c9ssl7tml): LUNC delegated to validators (plus any LUNC in the unbonding queue), liquid LUNC (uluna) and liquid USTC (uusd). Other native denoms on the account are not counted. This is treasury only and is not part of WESO DeFi protocol TVL.',
  timetravel: false,
  terra: { tvl },
}
