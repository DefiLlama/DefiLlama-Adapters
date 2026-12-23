const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokensExport } = require('../helper/sumTokens')
const { get_account_tvl } = require('../helper/chain/eos')
const sui = require('../helper/chain/sui')

// Each chain's vault holds what backs the tokens Alcor Bridge mints on Telos.
// Docs and addresses: https://telos.alcor.exchange/api/bridge/docs/bot

const SUI_VAULT = '0x9ed73de17914b0c146f0699774e014c4b529b55a65fedc9f4a5a521152ec682a'

// The Sui vault is a shared object that keeps one Balance<T> per coin type in a Bag.
async function suiTvl(api) {
  const vault = await sui.getObject(SUI_VAULT)
  const fields = await sui.getDynamicFieldObjects({ parent: vault.fields.balances.fields.id.id })
  for (const field of fields) {
    const coinType = field.type.match(/::balance::Balance<(.+)>>$/)[1]
    api.add(coinType, field.fields.value)
  }
}

// Native WAX, XPR and A locked on their own chains in bridge.alcor
function antelopeTvl(chain, token) {
  return async (api) => {
    const balances = await get_account_tvl(['bridge.alcor'], [token], chain)
    for (const [geckoId, amount] of Object.entries(balances)) api.addCGToken(geckoId, amount)
  }
}

module.exports = {
  methodology: 'Assets locked in the Alcor Bridge vault on each chain, backing the tokens minted on Telos: AlcorVault on Ethereum, BNB Chain, Polygon and Base, the TronVault, the TON, NEAR and Sui vaults, the Solana program vault, and bridge.alcor on WAX, XPR and Vaulta.',
  ethereum: {
    tvl: sumTokensExport({
      owner: '0x3e447d533321ad6a8412f97034ac295a9ff8d858',
      tokens: [ADDRESSES.null, ADDRESSES.ethereum.USDC, ADDRESSES.ethereum.USDT],
    }),
  },
  bsc: {
    tvl: sumTokensExport({
      owner: '0x53F18eaa8Bf8099b5bA21Bb7E11ed311b677690e',
      tokens: [ADDRESSES.null, ADDRESSES.bsc.USDT, ADDRESSES.bsc.USDC],
    }),
  },
  polygon: {
    tvl: sumTokensExport({
      owner: '0x15bbd21148f98c4daeb30450eb05666f7859993d',
      tokens: [ADDRESSES.null, ADDRESSES.polygon.USDC_CIRCLE],
    }),
  },
  base: {
    tvl: sumTokensExport({
      owner: '0x94Dc60Fe5074dCCecDB01cE14BcD79a27B25B995',
      tokens: [ADDRESSES.null, ADDRESSES.base.USDC],
    }),
  },
  tron: {
    tvl: sumTokensExport({
      owner: 'TVSnKTFjubyaGHjmsrd14u8UZcx9vhohuG',
      tokens: [ADDRESSES.null, ADDRESSES.tron.USDT],
    }),
  },
  ton: {
    tvl: sumTokensExport({
      owner: '0:35f5af9bc4e525499c8930a24cdb7c5f2eea36c5bdc0a48846dd03d8509075c7',
      tokens: [ADDRESSES.null, ADDRESSES.ton.USDT],
    }),
  },
  near: {
    tvl: sumTokensExport({
      owner: 'alcor-bridge.near',
      tokens: [
        '17208628f84f5d6ad33f0da3bbbeb27ffcb398eac501a31bd6ad2011e36133a1', // USDC
        'usdt.tether-token.near',
      ],
    }),
  },
  solana: {
    // the program's ["vault"] PDA: holds SOL and owns the vault's token accounts
    tvl: sumTokensExport({
      owner: 'EepNLBW7GmHd1yua6A6N96sBZp9MUZnRqyLj8oyckydu',
      solOwners: ['EepNLBW7GmHd1yua6A6N96sBZp9MUZnRqyLj8oyckydu'],
      tokens: [ADDRESSES.solana.USDC, ADDRESSES.solana.USDT],
    }),
  },
  sui: { tvl: suiTvl },
  wax: { tvl: antelopeTvl('wax', ['eosio.token', 'WAX', 'wax']) },
  proton: { tvl: antelopeTvl('proton', ['eosio.token', 'XPR', 'proton']) },
  eos: { tvl: antelopeTvl('eos', ['core.vaulta', 'A', 'vaulta']) },
}
