const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokens2 } = require('../helper/unwrapLPs')

// MERIDIAN on Ink Mainnet (https://meridianx.fun)
// MeridianV3Factory deploys single-sided Uniswap V3 pools and permanently holds the LP NFTs
// (only collectFees is callable; no liquidity withdrawal or NFT transfer exists).
// Only the quote/anchor side is counted for V3 locked liquidity; launched tokens and uncollected fees are excluded.
const V3_NPM = '0xC0836E5B058BBE22ae2266e1AC488A1A0fD8DCE8'
const MERIDIAN_V3_FACTORY = '0x7c504193ce1aC4Ae4C54187CB7ce526c135c88bc'
const DEEPX_VAULT_FACTORY = '0x8cee3641cf588beb56d347f953ce5da690b03588'
const MERIDIAN_STAKING = '0xc2842f9e1a65c846cdb362d55fdb2e65a100577a'
const MRDN_TOKEN = '0xe7d95AF2A587407fCEfc732c8755c3A693bf37E6'

const QUOTES = [
  ADDRESSES.ink.WETH,
  ADDRESSES.ink.USDC,
  ADDRESSES.ink.USDT0,
  '0xe343167631d89B6Ffc58B88d6b7fB0228795491D', // USDG
  '0x73E0C0d45E048D25Fc26Fa3159b0aA04BfA4Db98', // kBTC
  '0xA3D68b74bF0528fdD07263c60d6488749044914b', // weETH
  '0xa8ddb5Cd96b5222AFe198316E9A57CAA642850D5', // wNVDAx
  '0xc3FdBe3A68EE5dE461D30415a8165cf9Aefe1171', // wTSLAx
  '0x943BF64D566c32A2Bcd41AC92FB63C111cC9De8f', // wAAPLx
  '0x8e2eeD8b8B5E13Ea7BF38e50d7821d2C57309072', // wSPCXx
  '0x30987adF0B11dc698438a99BA04ec3a1AB2c7EaB', // wMSTRx
  '0x7d87fD6A379714194a797c0bBB8B40c30D250856', // wNFLXx
  '0x4A2df09536F62341C9f946427D16414C04e21342', // wPLTRx
  '0xE7E553Cd128F0011777323A0b44a7b96EA1CB540', // wSPYx
  '0x4C1AE29c159838fC1b224636E28E086EB69101f7', // wQQQx
  '0x9ED51B856159c7CF26c1ecE673aBD248F21Bcc9E', // wRDDTx
  '0x459D3ae62B86cC6125e06260DddFd3AFED24A877', // wGMEx
  '0xc6639026a3a862cd4fcbae3f67cB2D25A2959d37', // wMCDx
]

const VAULT_FACTORY_ABI =
  'function getAllVaults() view returns ((address vault, address anchorToken, string name, string symbol, string underlyingSymbol, uint8 leverage, uint256 tvlCapAnchor)[])'

async function tvl(api) {
  // 1. Quote-token side of permanently locked Uniswap V3 LP positions owned by MeridianV3Factory
  await sumTokens2({
    api,
    owners: [MERIDIAN_V3_FACTORY],
    resolveUniV3: true,
    uniV3ExtraConfig: { nftAddress: V3_NPM },
    uniV3WhitelistedTokens: QUOTES,
  })

  // 2. Collateral held inside MeridianX (DeepX) leveraged xStock vaults
  const vaults = await api.call({
    target: DEEPX_VAULT_FACTORY,
    abi: VAULT_FACTORY_ABI,
  })
  const tokensAndOwners = vaults.map((v) => [v.anchorToken, v.vault])
  await sumTokens2({ api, tokensAndOwners })
}

async function staking(api) {
  const totalStaked = await api.call({
    target: MERIDIAN_STAKING,
    abi: 'uint256:totalStaked',
  })
  api.add(MRDN_TOKEN, totalStaked)
}

module.exports = {
  methodology:
    'TVL counts the quote-token side (WETH, USDC, USDT0, kBTC, and wrapped xStocks) of permanently locked Uniswap V3 liquidity positions held by MeridianV3Factory plus collateral deposited in MeridianX leveraged vaults on Ink Mainnet. Launched tokens and uncollected fees are excluded. Staking counts $MRDN deposited in MeridianStaking.',
  doublecounted: true,
  start: '2026-12-17',
  ink: {
    tvl,
    staking,
  },
}
