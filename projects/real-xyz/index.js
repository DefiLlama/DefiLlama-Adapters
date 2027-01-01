const { getObject } = require('../helper/chain/iota')

// collateral::Vault<USDT0>, listed in https://github.com/realmarkets/rust-sdk
const VAULT = '0xce941d9171b75780315a19af37e6381f76ec902cc6b3e2b3c774431730bb9d6c'

async function tvl(api) {
  const vault = await getObject(VAULT)
  const balance = vault?.fields?.balance
  if (!balance) throw new Error('REAL: vault balance not found')
  api.addCGToken('usdt0', balance / 1e6)
}

module.exports = {
  timetravel: false,
  methodology: "USDT0 held in REAL's collateral vault on IOTA, which backs all trading accounts. Includes REAL's insurance account and any trading fees kept in the vault.",
  iota: { tvl },
}
