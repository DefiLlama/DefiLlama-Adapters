const sui = require("../helper/chain/sui");

const VAULT_TYPE = '0x01c389a85310b47e7630a9361d4e71025bc35e4999d3a645949b1b68b26f2273::vault::Vault'
const SUPPLY_POOL_TYPE = '0x51e0ccce48f0763f98f1cb4856847c2e1531adacada99cdd7626ab999db57523::supply_pool::SupplyPool'

const parseFirstTypeArg = (type) => type.slice(type.indexOf('<') + 1, type.indexOf(',')).trim()

async function tvl(api) {
  const vaults = await sui.getObjectsByType(VAULT_TYPE)
  const supplyPools = await sui.getObjectsByType(SUPPLY_POOL_TYPE)


  for (const vault of vaults) {
    const freeBalance = BigInt(vault.fields.free_balance)
    if (freeBalance > 0n)
      api.add(parseFirstTypeArg(vault.type), freeBalance.toString())
  }

  for (const pool of supplyPools) {
    const availableBalance = BigInt(pool.fields.available_balance)
    if (availableBalance > 0n)
      api.add(parseFirstTypeArg(pool.type), availableBalance.toString())
  }
}

async function borrowed(api) {
  const supplyPools = await sui.getObjectsByType(SUPPLY_POOL_TYPE)

  for (const pool of supplyPools) {
    const tType = parseFirstTypeArg(pool.type)
    const facilEntries = pool.fields.debt_info?.fields?.contents || []

    let recoverableDebt = 0n
    for (const entry of facilEntries) {
      const reg = entry.fields.value.fields.debt_registry.fields
      const liabX64 = BigInt(reg.liability_value_x64)
      const supplyX64 = BigInt(reg.supply_x64)
      // Exclude bad debt from the Dec 20, 2026 debt-share inflation exploit
      // (normal facilities have supply_x64 <= liability_value_x64; exploited ones are >10,000x)
      if (liabX64 === 0n || supplyX64 > liabX64 * 100n) continue
      recoverableDebt += liabX64 >> 64n
    }

    if (recoverableDebt > 0n)
      api.add(tType, recoverableDebt.toString())
  }
}

module.exports = {
  timetravel: false,
  sui: {
    tvl,
    borrowed,
  },
};

