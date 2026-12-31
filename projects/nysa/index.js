const { BorshAccountsCoder } = require('@project-serum/anchor')
const { getMultipleAccounts, sumTokens2 } = require('../helper/solana')
const ADDRESSES = require('../helper/coreAssets.json')
const kaminoIdl = require('../kamino-lending/kamino-lending-idl.json')
const kvaultIdl = require('../gauntlet/kvault-idl.json')

const PROGRAM = 'KLend2g3cP87fffoy8q1mQqGKjrxjC8boSyAYavgmjD'
const VAULT_PROGRAM = 'KvauGMspG5k6rtzrqqn7WNn3oZdyKqLKwK2XWQ8FLjd'
const MARKET = 'F4uLsGZT4YnHDcemtoYDz2LBZKLmwTB1wzkwS6oqygvy'
// Live market and vault configuration: https://github.com/Nysa-Finance/nysa-frontend/blob/main/shared/config.js
const RESERVES = [
  ['rpTGWR3JDjjPfXLCg5Fx1GpSdUxPt1pxW7fwXGUT6js', 'A1KLoBrKBde8Ty9qtNQUtq3C2ortoC3u7twggz7sEto6'], // USDY
  ['GQr5hXuRgHAmguh6EqcpeJXrMyqCQch4P6XkSvawwNk2', ADDRESSES.solana.USDC],
]
// Kamino Earn vaults curated by Nysa
const VAULTS = [
  ['2Qxsj1hi95avkp7sANDmbVT5TwqRPGsutuvJasJK9xL7', ADDRESSES.solana.USDC], // RWA Prime
]
const Q60 = 1n << 60n
const coder = new BorshAccountsCoder(kaminoIdl)
const vaultCoder = new BorshAccountsCoder(kvaultIdl)

/**
 * Load Nysa's reserves and reject missing or mismatched on-chain accounts.
 * @param {object} api DefiLlama chain API used for Solana account reads.
 * @returns {Promise<object[]>} Decoded reserves with verified program, market, and mint, in RESERVES order.
 */
async function getReserves(api) {
  const accounts = await getMultipleAccounts(RESERVES.map(([address]) => address), { api })
  return RESERVES.map(([address, mint], i) => {
    const account = accounts[i]
    if (!account) throw new Error(`Nysa: missing reserve ${address}`)
    if (account.owner.toString() !== PROGRAM) throw new Error(`Nysa: unexpected program owner for reserve ${address}`)

    const reserve = coder.decode('Reserve', account.data)
    if (reserve.lendingMarket.toString() !== MARKET) throw new Error(`Nysa: unexpected lending market for reserve ${address}`)
    if (reserve.liquidity.mintPubkey.toString() !== mint) throw new Error(`Nysa: unexpected mint for reserve ${address}`)
    return reserve
  })
}

/**
 * Load Nysa's vaults and reject missing or mismatched on-chain accounts.
 * @param {object} api DefiLlama chain API used for Solana account reads.
 * @returns {Promise<object[]>} Decoded vault states with verified program and token mint.
 */
async function getVaults(api) {
  const accounts = await getMultipleAccounts(VAULTS.map(([address]) => address), { api })
  return VAULTS.map(([address, mint], i) => {
    const account = accounts[i]
    if (!account) throw new Error(`Nysa: missing vault ${address}`)
    if (account.owner.toString() !== VAULT_PROGRAM) throw new Error(`Nysa: unexpected program owner for vault ${address}`)

    const vault = vaultCoder.decode('VaultState', account.data)
    if (vault.tokenMint.toString() !== mint) throw new Error(`Nysa: unexpected mint for vault ${address}`)
    return vault
  })
}

/**
 * Load reserves and vaults, with the vaults' cToken balance in each of Nysa's reserves.
 * @param {object} api DefiLlama chain API used for Solana account reads.
 * @returns {Promise<{ reserves: { reserve: object, vaultCtokens: bigint }[], vaults: object[] }>} Decoded accounts.
 */
async function load(api) {
  const [reserves, vaults] = await Promise.all([getReserves(api), getVaults(api)])
  const ctokens = {}
  for (const vault of vaults)
    for (const { reserve, ctokenAllocation } of vault.vaultAllocationStrategy) {
      const address = reserve.toString()
      ctokens[address] = (ctokens[address] ?? 0n) + BigInt(ctokenAllocation.toString())
    }
  return { reserves: reserves.map((reserve, i) => ({ reserve, vaultCtokens: ctokens[RESERVES[i][0]] ?? 0n })), vaults }
}

/**
 * Pro-rata share of a reserve amount for a cToken balance.
 * @param {bigint} amount Reserve amount in raw token units.
 * @param {bigint} ctokens cToken balance.
 * @param {object} reserve Decoded reserve.
 * @returns {bigint} Share in raw token units, truncated.
 */
function share(amount, ctokens, reserve) {
  const supply = BigInt(reserve.collateral.mintTotalSupply.toString())
  return supply > 0n ? amount * ctokens / supply : 0n
}

/**
 * Debt of a reserve in raw token units, truncating sub-atomic Q60 dust.
 * @param {object} reserve Decoded reserve.
 * @returns {bigint} Outstanding debt.
 */
function debtOf(reserve) {
  return BigInt(reserve.liquidity.borrowedAmountSf.toString()) / Q60
}

/**
 * Vault AUM plus the market's supply vault balances, counting vault deposits into the market once.
 * @param {object} api DefiLlama chain API receiving raw token balances.
 * @returns {Promise<object>} Token balances.
 */
async function tvl(api) {
  const { reserves, vaults } = await load(api)
  // Vault AUM by the vault's own accounting (prevAumSf), as DefiLlama's curator helper counts Kamino Earn vaults:
  // idle tokens plus deposits in Kamino reserves, including the part lent to borrowers.
  const aum = {}
  for (const vault of vaults) {
    const mint = vault.tokenMint.toString()
    aum[mint] = (aum[mint] ?? 0n) + BigInt(vault.prevAumSf.toString()) / Q60
  }
  // The vaults' share of unborrowed liquidity in Nysa's reserves sits in the supply vaults counted below: leave it out of AUM.
  for (const { reserve, vaultCtokens } of reserves) {
    const mint = reserve.liquidity.mintPubkey.toString()
    if (aum[mint] === undefined) continue
    aum[mint] -= share(BigInt(reserve.liquidity.availableAmount.toString()), vaultCtokens, reserve)
  }
  for (const [mint, amount] of Object.entries(aum))
    if (amount > 0n) api.add(mint, amount.toString())
  return sumTokens2({ api, tokenAccounts: reserves.map(({ reserve }) => reserve.liquidity.supplyVault.toString()) })
}

/**
 * Add debt in Nysa's market funded by suppliers other than the vaults, whose lent-out deposits are already in TVL.
 * @param {object} api DefiLlama chain API receiving borrowed token balances.
 * @returns {Promise<void>} Resolves after adding debt for each validated reserve.
 */
async function borrowed(api) {
  const { reserves } = await load(api)
  for (const { reserve, vaultCtokens } of reserves) {
    const debt = debtOf(reserve)
    api.add(reserve.liquidity.mintPubkey.toString(), (debt - share(debt, vaultCtokens, reserve)).toString())
  }
}

module.exports = {
  doublecounted: true, // DefiLlama confirmed these deposits overlap Kamino Lend TVL.
  timetravel: false,
  methodology: 'Counts the AUM of Nysa\'s curated Kamino Earn vault (RWA Prime) as DefiLlama counts other Kamino Earn curators: USDC held by the vault plus its deposits in Kamino reserves, including the part lent to borrowers. Adds USDY collateral and unborrowed USDC in the liquidity supply vaults of Nysa\'s curated Kamino market on Solana, leaving out the vault\'s own share so its deposits into the market are counted once. Borrowed reports outstanding debt in Nysa\'s market funded by suppliers other than the vault. Collateral receipt tokens, vault shares, undistributed incentives, and Farm Points are not added to TVL. These deposits overlap Kamino TVL, so the adapter is marked doublecounted.',
  solana: { tvl, borrowed },
}
