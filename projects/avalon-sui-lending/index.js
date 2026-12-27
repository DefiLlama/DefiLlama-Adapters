const ADDRESSES = require('../helper/coreAssets.json')
const sui = require('../helper/chain/sui')

const config = {
  accessConfig: '0x366a6d8763663b4db63e83bedd047676edac4476f7b47ba795df1cba3975177f', // names the treasury
  reserve: '0x2683a2f662d6d7416e19eb24eca2dd23fe79c36c076a3374fe9f6ca1b670739e', // PoolManagerReserveInformation
  fbtc: '0xb3bf4bf56eec2d32e31fabc7547357002305e4244cc9a81f8f56ae6e6b431ee4::locked_fbtc::LOCKED_FBTC',
  usdc: ADDRESSES.sui.USDC_CIRCLE,
}

// The pool contract holds no coins: supplied FBTC goes straight to the treasury.
const tvl = async (api) => {
  const accessConfig = await sui.getObject(config.accessConfig)
  return sui.sumTokens({ owners: [accessConfig.fields.treasury], tokens: [config.fbtc], api })
}

const borrowed = async (api) => {
  const reserve = await sui.getObject(config.reserve)
  api.add(config.usdc, reserve.fields.total_debt)
}

module.exports = {
  methodology: 'Counts the FBTC collateral held in the Avalon Sui Lending treasury as TVL, and the outstanding USDC debt as borrowed.',
  timetravel: false,
  sui: {
    tvl,
    borrowed,
  },
}
