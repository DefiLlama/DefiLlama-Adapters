const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokens2 } = require('../helper/unwrapLPs')

const almProxy = {
  ethereum: '0x491EDFB0B8b608044e227225C715981a30F3A44E',
  base: '0x9B746dBC5269e1DF6e4193Bcb441C0FbBF1CeCEe',
  avax: '0x7107DD8F56642327945294a18A4280C78e153644',
  plume_mainnet: '0x1DB91ad50446a671e2231f77e00948E68876F812',
  robinhood: '0x29626c2d8Ca49A51E4dECEEc5499e52983c42BD5',
}

// Diamond PAU ALM proxy (ALLOCATOR-GROVE-A), its Grove Basin shares are self-minted USDS and not counted
const PAU_PROXY = '0x0DcD9298e163dFD3c0B5b00F0d9093C36e40A153'

const tokenConfigs = {
  ethereum: [
    '0x8c213ee79581Ff4984583C6a801e5263418C4b86', // JTRSY (Janus Henderson via Centrifuge)
    '0x6a9DA2D710BB9B700acde7Cb81F10F1fF8C89041', // BUIDL-I (BlackRock via Securitize)
    '0x5a0f93d040de44e78f251b03c43be9cf317dcf64', // JAAA (Janus Henderson via Centrifuge)
    '0x51C2d74017390CbBd30550179A16A1c28F7210fc', // STAC (BNY Mellon via Securitize)
    '0xFa82580c16A31D0c1bC632A36F82e83EfEF3Eec0', // aEthRLUSD (Aave Core)
    '0xE3190143Eb552456F88464662f0c0C4aC67A77eB', // aHorRwaRLUSD (Aave Horizon)
    ADDRESSES.mantle.AUSD, // AUSD (Agora)
    ADDRESSES.ethereum.USDC,
  ],
  base: [
    ADDRESSES.base.USDC,
  ],
  avax: [
    '0x58f93d6b1ef2f44ec379cb975657c132cbed3b6b', // JAAA (Janus Henderson via Centrifuge on Avalanche)
    '0x2C0aDFF8e114f3cA106051144353aC703D24B901', // GACLO-1 (Galaxy Arch CLO)
    ADDRESSES.avax.USDC,
  ],
  plume_mainnet: [
    '0x9477724Bb54AD5417de8Baff29e59DF3fB4DA74f', // ACRDX (Apollo via Centrifuge on Plume)
  ],
  robinhood: [
    ADDRESSES.robinhood.USDG,
  ],
}

const morphoVaultConfigs = {
  ethereum: [
    '0xBeefF08dF54897e7544aB01d0e86f013DA354111', // grove-bbqUSDC-V2
    '0xBEEfF0d672ab7F5018dFB614c93981045D4aA98a', // grove-bbqAUSD-V2
    '0xBEEf2B5FD3D94469b7782aeBe6364E6e6FB1B709', // grove-bbqUSDC
    '0x80ac24aA929eaF5013f6436cdA2a7ba190f5Cc0b', // syrupUSDC (Maple, ERC-4626; held May-Jul 2026)
  ],
  base: [
    '0xBeEf2d50B428675a1921bC6bBF4bfb9D8cF1461A', // grove-bbqUSDC
    '0xbeef0e0834849aCC03f0089F01f4F1Eeb06873C9', // steakUSDC-V2
    '0xbeef0786756810478b88982DE00F3CD7fdB8e7c7', // Grove x Steakhouse USDC
  ],
  robinhood: [
    '0xBEEff039907422219Fb367e525954DDC092854d9', // Grove x Steakhouse USDG
  ],
}

const curveConfigs = {
  ethereum: [
    {
      address: '0xE79C1C7E24755574438A26D5e062Ad2626C04662', // CURVE AUSD/USDC
      coinIndices: [0, 1],
    },
  ],
}

const MULTICALL3 = '0xcA11bde05977b3631167028862bE2a173976CA11'
const tryAggregateAbi = 'function tryAggregate(bool requireSuccess, (address target, bytes callData)[] calls) view returns ((bool success, bytes returnData)[])'

// The code size of an address at a block, read as a contract creation whose bytecode returns EXTCODESIZE(address), so it
// goes through the same archive-aware call path as the balance reads.
async function codeSizeAt(api, address, block) {
  const out = await api.provider.call({ data: '0x73' + address.slice(2).toLowerCase() + '3b60005260206000f3', blockTag: block })
  return BigInt(out)
}

// The owner's balance of each target, or null for a target with no code at the block the read used (deployed later).
// A revert, an answer that is not one 32-byte word, an empty answer from deployed code, or an empty answer on a read
// with no pinned block (sent to latest, so its code cannot be checked at the same block) fails the day.
async function balancesAt(api, targets, owner) {
  if (!targets.length) return []
  const callData = '0x70a08231' + owner.slice(2).toLowerCase().padStart(64, '0') // balanceOf(owner)
  const results = await api.call({ target: MULTICALL3, abi: tryAggregateAbi, params: [false, targets.map((target) => [target, callData])] })
  const block = api.block // set by the read itself on a past day, unset when the read went to latest
  return Promise.all(results.map(async ({ success, returnData }, i) => {
    const target = targets[i]
    if (!success) throw new Error(`grove: balanceOf reverted on ${api.chain}:${target}`)
    if (/^0x[0-9a-fA-F]{64}$/.test(returnData)) return BigInt(returnData).toString()
    if (returnData === '0x' && block != null && (await codeSizeAt(api, target, block)) === 0n) return null
    if (returnData !== '0x') throw new Error(`grove: balanceOf answered malformed data on ${api.chain}:${target}`)
    throw new Error(`grove: balanceOf answered nothing on ${api.chain}:${target} at block ${block ?? 'latest'}, and its code is there or cannot be checked`)
  }))
}

async function tvl(api) {
  if (api.chain === 'robinhood' && api.timestamp && api.timestamp < 1784160000) return {}

  const tokens = tokenConfigs[api.chain] || []
  const proxy = almProxy[api.chain]

  if (tokens.length > 0) {
    const balances = await balancesAt(api, tokens, proxy)
    tokens.forEach((token, i) => { if (balances[i] !== null) api.add(token, balances[i]) })
  }

  // Remove up to $50M GALCO seeded by Grove from TVL
  if (api.chain === 'avax') {
    const GALCO = 'avax:0x2C0aDFF8e114f3cA106051144353aC703D24B901'
    const SEED_AMOUNT = 50_000_000e6
    const balances = api.getBalances()
    const galcoBal = Number(balances[GALCO] || 0)
    if (galcoBal > 0) {
      balances[GALCO] = String(Math.max(0, galcoBal - SEED_AMOUNT))
    }
  }
  
  await addMorphoVaultBalances(api)
  await addCurveBalances(api)

  // Uniswap V3 AUSD/USDC positions held by the ALM proxy and the PAU proxy
  if (api.chain === 'ethereum')
    await sumTokens2({ api, owners: [almProxy.ethereum, PAU_PROXY], resolveUniV3: true })
}

async function addMorphoVaultBalances(api) {
  const configured = morphoVaultConfigs[api.chain] || []
  const allShares = await balancesAt(api, configured, almProxy[api.chain])
  const held = configured.map((vault, i) => [vault, allShares[i]]).filter(([, shares]) => shares !== null && shares !== '0')
  if (!held.length) return
  const vaults = held.map(([vault]) => vault)
  const shares = held.map(([, s]) => s)
  const assets = await api.multiCall({
    abi: 'function convertToAssets(uint256 shares) view returns (uint256)',
    calls: vaults.map((vault, i) => ({ target: vault, params: shares[i] })),
  })
  const underlyings = await api.multiCall({
    abi: 'address:asset',
    calls: vaults,
  })

  api.add(underlyings, assets)
}

async function addCurveBalances(api) {
  const curvePools = curveConfigs[api.chain]
  if (!curvePools || curvePools.length === 0) return

  for (const curvePool of curvePools) {
    const [lpBalance] = await balancesAt(api, [curvePool.address], almProxy[api.chain])
    if (lpBalance === null || lpBalance === '0') continue
    const totalSupply = await api.call({ abi: 'erc20:totalSupply', target: curvePool.address })
    const shares = lpBalance / totalSupply

    for (const coinIndex of curvePool.coinIndices) {
      const [coinBalance, coinAddress] = await api.batchCall([
        { abi: 'function balances(uint256) public view returns (uint256)', target: curvePool.address, params: coinIndex },
        { abi: 'function coins(uint256) public view returns (address)', target: curvePool.address, params: coinIndex },
      ])
      api.add(coinAddress, coinBalance * shares)
    }
  }
}

module.exports = {
  methodology: 'Counts the value of assets held by the Grove ALM Proxy on Ethereum, Base, Avalanche, Plume and Robinhood Chain and by the Grove PAU proxy on Ethereum, including RWA tokens, Aave aTokens, ERC-4626 vault shares (Morpho, Maple), Curve LP positions, Uniswap V3 positions and stablecoins. Excludes self-minted USDS held in Grove Basins and up to $50M of GACLO tokens from grove anchor allocation: https://investor.galaxy.com/news-releases/news-release-details/galaxy-announces-initial-closing-debut-tokenized-clo-75-million',
  start: '2025-06-25',
}

Object.keys(tokenConfigs).forEach((chain) => {
  module.exports[chain] = { tvl }
})
