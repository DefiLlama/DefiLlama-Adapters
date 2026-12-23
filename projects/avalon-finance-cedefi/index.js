const ADDRESSES = require('../helper/coreAssets.json')
const bitcoinAddressBook = require('../helper/bitcoin-book/index.js')
const sui = require('../helper/chain/sui')

const abi = {
  "getPoolManagerReserveInformation": "function getPoolManagerReserveInformation() view returns (tuple(uint256 userAmount, uint256 collateral, uint256 debt, uint256 claimableUSDT, uint256 claimableBTC) poolManagerReserveInfor)"
}

const config = {
  ethereum: { poolAddress: "0x02feDCff97942fe28e8936Cdc3D7A480fdD248f0", lfbtcAddress: "0x3119a1AD5B63A000aB9CA3F2470611eB997B93B9", usdtAddress: ADDRESSES.ethereum.USDT, },
}

// @dev btcOwnersOfCedefi: Bitcoin owners of the Avalon CeDefi pool contract.
const btcOwnersOfCedefi = bitcoinAddressBook.avalonCedefi

// @dev getMetrics: call to get the collateral and debt of the Avalon CeDefi pool contract.
const getMetrics = async (api, borrowed) => {
  const { poolAddress, lfbtcAddress, usdtAddress } = config[api.chain]
  const marketData = await api.call({ abi: abi.getPoolManagerReserveInformation, target: poolAddress, });
  // @note: no more count collateral on Ethereum, count collateral on Bitcoin instead
  // const balanceOfCollateral = marketData.collateral;
  const balanceOfDebt = marketData.debt;
  if (!borrowed) {
    // pool balance of lfbtc
    const balance = await api.call({  abi: 'erc20:balanceOf', target: config[api.chain].lfbtcAddress, params: poolAddress})
    api.add(config[api.chain].lfbtcAddress, balance)
  }

  if (borrowed)
    api.add(usdtAddress, balanceOfDebt);
  // else
  //   api.add(lfbtcAddress, balanceOfCollateral);
}

// Sui: the same CeDeFi pool in Move. Supplied FBTC goes straight to the treasury multisig and loans are sent from
// the admin's own USDT, so the pool contract itself holds no coins.
// Collateral bridged out of the Ethereum pool lands at bridgeRecipient, which funds the treasury when supplied.
const suiConfig = {
  accessConfig: '0x366a6d8763663b4db63e83bedd047676edac4476f7b47ba795df1cba3975177f', // names the treasury
  reserve: '0x2683a2f662d6d7416e19eb24eca2dd23fe79c36c076a3374fe9f6ca1b670739e', // PoolManagerReserveInformation
  fbtc: '0xb3bf4bf56eec2d32e31fabc7547357002305e4244cc9a81f8f56ae6e6b431ee4::locked_fbtc::LOCKED_FBTC',
  usdt: ADDRESSES.sui.suiUSDT,
  bridgeRecipient: '0xe02cf78a3dadd12acca826be3413db04812399f647784a7d440b5eee7b9de3ff',
}

const suiTvl = async (api) => {
  const accessConfig = await sui.getObject(suiConfig.accessConfig)
  return sui.sumTokens({ owners: [accessConfig.fields.treasury, suiConfig.bridgeRecipient], tokens: [suiConfig.fbtc], api })
}

const suiBorrowed = async (api) => {
  const reserve = await sui.getObject(suiConfig.reserve)
  api.add(suiConfig.usdt, reserve.fields.total_debt)
}

module.exports = {
  methodology: `lfbtc collateral, USDT debt of Avalon CeDefi pool contract and Bitcoin owners of the Avalon CeDefi pool contract`,
  doublecounted: false,
  ethereum: {
    tvl: (api) => getMetrics(api, false),
    borrowed: (api) => getMetrics(api, true),
  },
  sui: {
    tvl: suiTvl,
    borrowed: suiBorrowed,
  },
  // bitcoin: {
  //   tvl: sdk.util.sumChainTvls([
  //     sumTokensExport({ owners: btcOwnersOfCedefi }),
  //   ]),
  // },
}

delete module.exports.bitcoin
