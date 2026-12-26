const { uniV3Export } = require('../helper/uniswapV3')
const { getConnection, sumTokens2, decodeAccount } = require('../helper/solana')
const { PublicKey } = require('@solana/web3.js')

const factory = '0x0bfbcf9fa4f9c56b0f40a671ad40e0805a091865'
const programId = 'HpNfyc2Saw7RKkQd8nEL4khUcuPhQ7WwY1B2qjx8jxFq'

const solTvl = async () => {
  // throw new Error('pcs v3 returns incorrect tvl')
  const connection = getConnection()
  const accounts = await connection.getProgramAccounts(new PublicKey(programId), { filters: [{ dataSize: 1544 }] })

  const tokenAccounts = []
  for (const account of accounts) {
    const poolData = decodeAccount('pancakeswapV3Pool', account.account)

    if (poolData.vaultA && poolData.vaultB) {
      tokenAccounts.push(poolData.vaultA.toString())
      tokenAccounts.push(poolData.vaultB.toString())
    }
  }

  return await sumTokens2({ tokenAccounts, })
}

module.exports = {
  solana: { tvl: solTvl },
  ...uniV3Export({
    bsc: {
      // ~50k pools holding ~100k tokens, of which a few thousand have a price: pools under $100 are read once a week
      factory, fromBlock: 26956207, useLowValueCache: true, blacklistedTokens: [
        '0x860368babf32129c18306a70ce7db10c5b437072',
        '0xc476d3961f77645464acccce404eb17815a80878',
        '0xf8c7f403829cc0f9a37f126a3da41358c232acdf',
        '0x95e7c70b58790a1cbd377bc403cd7e9be7e0afb1',
        '0x454f4597582df557c2757403f47d3f3bbb890d43',
        '0xf1917602fff55a5ebccc7d03aead225dd9bf3776',
        '0x121a3fba8456ebce13964363ba35fea00c2aa3d2',
        '0xd24616870ca41bc01074446988faeb0085a71190',
        '0xb4357054c3dA8D46eD642383F03139aC7f090343', // PORT3 - hack
        '0x5f980533b994c93631a639deda7892fc49995839', // COSA - value higher than the token mcap
        '0x69633de1d26d6fbe7cf47b96bc12c410d50618d8', // USDX - $71.3M TVL, but only ~$2K of real liquidity to sell into
        '0xe446f07238d4a472cc9ea2905d24e057c9f786f0', // RZUSD - implausible $1T market cap; top 10 wallets hold ~100% of supply
        '0xe5c9e94b697cae5827a388b44dd404da689f5d85', // FINDEXY - implausible $61B market cap; top 10 wallets hold 99.99% of supply
        '0x7fd94b91dc084ff75e63e373578c9312107eb64b', // CrabAI - $6.1M TVL, but only ~$6K of real liquidity to sell into
        '0x9daf1a070f882d870a8d58d7a27041c752f3b88d', // MHORSE - $1.5M TVL, but only ~$2K of real liquidity to sell into
        '0xb8a1ed561c914f22bd69b0bb4558ad5a89feaae1', // ART - $1.1M TVL, but only ~$4K of real liquidity to sell into
      ]
    },
    ethereum: {
      factory, fromBlock: 16950685, blacklistedTokens: [
        '0xb4357054c3da8d46ed642383f03139ac7f090343', // PORT3 - hack, value higher than the token mcap
      ]
    },
    polygon_zkevm: { factory, fromBlock: 750148, },
    linea: { factory, fromBlock: 1445, permitFailure: true, },
    era: { factory: '0x1BB72E0CbbEA93c08f535fc7856E0338D7F7a8aB', fromBlock: 9413438, permitFailure: true,  },
    arbitrum: { factory, fromBlock: 101028949, blacklistedTokens: ['0x12d773bb0c679d4dfbaf700086dc5e399656f892', '0x1a6b3a62391eccaaa992ade44cd4afe6bec8cff1'] },
    base: { factory, fromBlock: 2912007, blacklistedTokens: [
      '0x8d010bf9c26881788b4e6bf5fd1bdc358c8f90b8', // DOT was hacked
    ] },
    op_bnb: { factory, fromBlock: 1721753, permitFailure: true, },
    monad: { factory, fromBlock: 23058782, },
    robinhood: { factory, fromBlock: 1, },
  })
}
