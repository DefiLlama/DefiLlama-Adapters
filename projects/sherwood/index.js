const ADDRESSES = require('../helper/coreAssets.json')
const { getLogs } = require('../helper/cache/getLogs')
const { PublicKey } = require('@solana/web3.js')
const { getConnection, getAssociatedTokenAddress, getMultipleAccounts, sumTokens2 } = require('../helper/solana')

// Each EVM vault registers new assets as they enter the shielded pool.
function vaultTvl(owner, fromBlock, quotes, isStaking = false) {
  return async (api) => {
    if (await api.getBlock() < fromBlock) return {}
    if (isStaking) {
      return api.sumTokens({ owner, tokens: [sherwoodAddresses[api.chain]], permitFailure: true })
    }
    const logs = await getLogs({
      api,
      target: owner,
      fromBlock,
      eventAbi: 'event TokenRegistered(uint256 indexed assetId, address indexed token)',
      onlyArgs: true,
    })

    const tokens = [...new Set([ADDRESSES.null, ...quotes, ...logs.map(l => l.token)]
      .map(t => t.toLowerCase()))]
      .filter(t => t !== sherwoodAddresses[api.chain])
    return api.sumTokens({ owner, tokens, permitFailure: true })
  }
}

const program = new PublicKey('GiZYK8HpC75FGAAamAiJryMrykGQAJ91gEGGtxzgtCmJ')
const pda = seed => PublicKey.findProgramAddressSync([Buffer.from(seed)], program)[0].toBase58()
const solPool = pda('sol_pool')
const config = pda('global_config')
const sherwoodAddresses = {
  'robinhood': '0xd4dc6b48ad73ec51e71d9b8f65568f88609b92c1',
  'ethereum': '0xbf38fe7766635c33af990f05364c72e5600ca5f1',
  'solana': '42gnPdvUrRgHyAkt6dXtwLd84HwX14CtwCx4wS6gjN33'
}

function solanaTvl(isStaking = false) {
  return async (api) => {
    if (isStaking) {
      const mint = sherwoodAddresses.solana
      const infos = await getMultipleAccounts([mint], { api })
      if (!infos[0]) return {}
      const tokenAccounts = [getAssociatedTokenAddress(mint, config, infos[0].owner)]
      return sumTokens2({ api, tokenAccounts })
    }
    const connection = getConnection()
    // Anchor Asset discriminator followed by the mint. Native SOL uses the wSOL
    // registry entry but lives in sol_pool, never in the config's wSOL account.
    const assets = await connection.getProgramAccounts(program, {
      filters: [{ memcmp: { offset: 0, bytes: 'gFx7FgR7gdM' } }],
      dataSlice: { offset: 8, length: 32 },
    })
    const mints = assets.map(({ account }) => new PublicKey(account.data).toBase58())
      .filter(mint => mint !== ADDRESSES.solana.SOL && mint !== sherwoodAddresses.solana)
    // The mint's owner determines whether the custody ATA uses Token or Token-2022.
    const infos = await getMultipleAccounts(mints, { api })
    const tokenAccounts = mints.map((mint, i) => getAssociatedTokenAddress(mint, config, infos[i].owner))
    const balances = await sumTokens2({ api, tokenAccounts, solOwners: [solPool] })

    // SolPool stores only its 8-byte discriminator and a one-byte bump.
    const sol = 'solana:' + ADDRESSES.solana.SOL
    const rent = await connection.getMinimumBalanceForRentExemption(9)
    if (balances[sol]) balances[sol] = Math.max(0, balances[sol] - rent)
    return balances
  }
}

module.exports = {
  methodology: 'TVL sums native ETH and registered ERC-20 balances in the Robinhood Chain and Ethereum vaults, plus SOL above rent in the Solana pool and registered tokens in the program’s associated token accounts.',
  robinhood: {
    tvl: vaultTvl('0xf54013b8BE8fdFcF0CD1fD727c803F16c2450736', 21248162, [ADDRESSES.robinhood.USDG]),
    staking: vaultTvl('0xf54013b8BE8fdFcF0CD1fD727c803F16c2450736', 21248162, [ADDRESSES.robinhood.USDG], true),
  },
  ethereum: {
    start: '2026-12-18',
    tvl: vaultTvl('0xF5Ba889964ffC6a90797F1fDdA0c8df713281D23', 26657428, [ADDRESSES.ethereum.USDG, ADDRESSES.ethereum.USDC]),
    staking: vaultTvl('0xF5Ba889964ffC6a90797F1fDdA0c8df713281D23', 26657428, [ADDRESSES.ethereum.USDG, ADDRESSES.ethereum.USDC], true),

  },
  solana: {
    start: '2026-10-20',
    tvl: solanaTvl(),
    staking: solanaTvl(true),
  },
}
