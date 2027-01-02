const { PublicKey } = require('@solana/web3.js')
const { getLogs2 } = require('../helper/cache/getLogs')
const { getConnection, sumTokens2 } = require('../helper/solana')

const launched = 'event Launched(address indexed market, address indexed token, address indexed creator, address quote, bool nativeAlpha)'

// LaunchFactory deployments per chain, oldest first, the last one takes new launches. fromBlock is at or before the factory's first launch.
// Markets of earlier factories keep trading. Earlier factories that never launched a market are left out.
const config = {
  robinhood: [
    { factory: '0xDD09b37A5293E8cc3e90F40aF694209DEFC188B1', fromBlock: 100276158 },
    { factory: '0xD45D538AA6Ab9261A638b9Df83312f823BB368fC', fromBlock: 103445727 },
    { factory: '0xDe76cF5B4495cE3EeAC9389cF69848735D3FFa88', fromBlock: 135935604 },
    { factory: '0xAc2685606d02d7A38FBE175aBF4aD4A55Bd04092', fromBlock: 141053209 },
  ],
  base: [
    { factory: '0x6Debac403C59b8b148677d971abE97815c5cB92b', fromBlock: 53231785 },
    { factory: '0x7cdd6aCD10144C89B630Bce8b2031d80df57628c', fromBlock: 53375932 },
    { factory: '0xD081B644D37C819d1f8583704F9f5E3e0cC2c51b', fromBlock: 71748363 },
  ],
  bsc: [
    { factory: '0x48E9f6E30E83037643Ff0614D2b5d79b1FFbcE45', fromBlock: 128055780 },
    { factory: '0x71abe80C8f08ebE5dac018601170e687ED737AC3', fromBlock: 131062839 },
    { factory: '0x0eadcAD047772eBE29036B3442C222Ec8D044145', fromBlock: 140053507 },
  ],
  ethereum: [
    { factory: '0x789e4DE6b582695eC71f4Ba9377d6920Af50A031', fromBlock: 26293059 },
    { factory: '0x2DC4f507BD30c6b5df90B288FaeCDeCE627386Ec', fromBlock: 26320476 },
    { factory: '0x7E951Df7F934c1C2916185239fB6776A2602613d', fromBlock: 26656644 },
  ],
  arc: [
    { factory: '0x52755b8ffc29D3d002fb63b76B851839bA04D6C9', fromBlock: 28430511 },
    { factory: '0x11A5ac5fC2A1e7D4bF61B781b0b784462C2BD9e7', fromBlock: 28998006 },
    { factory: '0x36e136a1792f38324fE18668122938D6C54254FE', fromBlock: 36892376 },
  ],
  monad: [
    { factory: '0xB2Aa70bF167AEc63DBC49f14F12d4301E5a3c2A8', fromBlock: 121283239 },
    { factory: '0x368aab14c17841e8F22CebD92219d40CAECb4Db2', fromBlock: 131680257 },
  ],
  avax: [
    { factory: '0xB2Aa70bF167AEc63DBC49f14F12d4301E5a3c2A8', fromBlock: 100053182 },
    { factory: '0x918A19d788e927Be837E1f5733BAeA2d406FDFE6', fromBlock: 103447149 },
  ],
  arbitrum: [
    { factory: '0xB2Aa70bF167AEc63DBC49f14F12d4301E5a3c2A8', fromBlock: 523406566 },
    { factory: '0x1bcc2f52BC7752B431b85BfBf0434f067c748D36', fromBlock: 534438855 },
  ],
  polygon: [
    { factory: '0xB2Aa70bF167AEc63DBC49f14F12d4301E5a3c2A8', fromBlock: 97230966 },
    { factory: '0xc0aC087C99069834b5Af9A205E32d702764fB59F', fromBlock: 99223050 },
  ],
  optimism: [
    { factory: '0xB2Aa70bF167AEc63DBC49f14F12d4301E5a3c2A8', fromBlock: 159550833 },
    { factory: '0x5Ba82D52309b3815dddAd6f385c84642D557c94e', fromBlock: 160970848 },
  ],
  unichain: [
    { factory: '0xB2Aa70bF167AEc63DBC49f14F12d4301E5a3c2A8', fromBlock: 63952253 },
    { factory: '0x5Ba82D52309b3815dddAd6f385c84642D557c94e', fromBlock: 66791380 },
  ],
  ink: [{ factory: '0x486dF81e026826455fD783C56AaAceD86CD4CC50', fromBlock: 64101293 }],
  hyperliquid: [{ factory: '0x2b55caaee5975d448EF2BfcCCD742c4a4cD160F2', fromBlock: 54244620 }],
  elysium: [{ factory: '0xB2Aa70bF167AEc63DBC49f14F12d4301E5a3c2A8', fromBlock: 27042702 }],
  xlayer: [
    { factory: '0xB2Aa70bF167AEc63DBC49f14F12d4301E5a3c2A8', fromBlock: 78987991 },
    { factory: '0x3482Cf3fB6Aa55ae4010Ce2B9F026f87eC1A85a5', fromBlock: 79933676 },
  ],
}

async function tvl(api) {
  const tokensAndOwners = []
  for (const { factory, fromBlock } of config[api.chain]) {
    const logs = await getLogs2({ api, target: factory, eventAbi: launched, fromBlock })
    logs.forEach(l => tokensAndOwners.push([l.quote, l.market]))
  }
  return api.sumTokens({ tokensAndOwners })
}

// ALPHA launch program on Solana
const SOLANA_PROGRAM = new PublicKey('r4yX8Q9Z5zSLY2fjoq1DgijfoHLru49zfikq79pa1fa')
// Base58 of the Anchor `Market` account discriminator
const MARKET_DISCRIMINATOR = 'dkokXHR3DTw'
// Market account: 8 discriminator, 5 header, then ten pubkeys, of which the quote vault is the seventh
const QUOTE_VAULT_OFFSET = 13 + 32 * 6

// Graduation moves the vault's balance to Meteora DAMM v2, so the balance needs no stage check
async function solanaTvl(api) {
  const markets = await getConnection().getProgramAccounts(SOLANA_PROGRAM, {
    filters: [{ memcmp: { offset: 0, bytes: MARKET_DISCRIMINATOR } }],
    dataSlice: { offset: QUOTE_VAULT_OFFSET, length: 32 },
  })
  return sumTokens2({ api, tokenAccounts: markets.map(m => new PublicKey(m.account.data).toBase58()) })
}

module.exports = {
  // Solana is read from current account state, which has no history
  timetravel: false,
  methodology: 'TVL is the pairing asset held by each ALPHA bonding-curve market. Markets are read from the factory Launched events on EVM chains and from the program Market accounts on Solana, and counted at the pairing asset balance they hold, which includes fees waiting to be settled. Graduated liquidity sits in Uniswap v4 or Meteora DAMM v2 and is not counted here.',
  solana: { tvl: solanaTvl },
}

Object.keys(config).forEach(chain => {
  module.exports[chain] = { tvl }
})
