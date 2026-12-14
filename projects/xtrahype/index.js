// Xtrahype: liquidity vaults, the XLP vault, staking vaults and the Elysium50 index on Elysium, and the HyperEVM vaults.
// Every figure is read on-chain at the block DefiLlama asks for. Nothing comes from an Xtrahype API.
//
// The vaults keep their tokens in other DEXs' pools (Uniswap v4 on Elysium, Project X / HyperSwap v3 on HyperEVM),
// so this TVL is also inside those DEXs' TVL: `doublecounted: true`.
//
// Left out on purpose:
// - XLP v0 0xd8DE06bdaAab0F1Bc703301d30d5e22a2273D524 (Elysium): the owner's own fee vault, not user deposits.
// - The fee splitters and routers: they only pass fees through.

const ELYSIUM = {
  stateView: '0x27eD73aE0652fdCf71d6793412A7525f32bE9dfE', // Uniswap v4 StateView on Elysium
  whype: '0xbA876237B0F021A6c6D852d6c26E107997cC5E81',
  xlp: '0xe49Cf730c36B7d7357F0f64f472493F4E9A1f0cA', // XLP vault v1 (public)
  liquidHype: '0x5B550c1DAd656B688Da2422baBb11470f5f419B0', // kHYPE staking vault
  elysium50: ['0x56598ea079DeDfa6b2492563CDC9eC8C0DE55a17', '0xEf64177532CA96F853F04B6c995df4f1ae61b8Ac'], // index, current and previous
  // Liquidity vaults (LiquidityVault v1/v2/v3), one Uniswap v4 pool each. Retired ones stay listed while they hold tokens.
  liquidityVaults: [
  '0x05D6A15d864A633DF9efC082aCFf7a2AB1e44911',
  '0xdaaac4cc69E28CD1a4A1A8F97db464375E52E298',
  '0x89CAa3c964769C56d8d77a9631b08a1740cadF58',
  '0xB7A3cFE218363E158A748aDfcb1A5a5FeD41c686',
  '0xE78475C23691e7Fa65131C176C0D3bD5a146aDCf',
  '0xF49AAD222D3b9937371701e411c97018285E6691',
  '0xD14C956837b124483707170fa2775160B66FDA2E',
  '0x19c4acb31d505650Fb0D4A96D77fc11C0d38aEd1',
  '0xA5b1C3Bd8D76931a37a2e43Fbc03b658375E3479',
  '0x43FCaf351E4d3cB775f30DCCfa410c9201B6201a',
  '0x8594521a488E3cEC3768449FB0F30DBaD16eE362',
  '0x2c820846a0AbeA00387Fe6626e6d9EA77903c406',
  '0x7D73f8a6C915d36436f08d7A26BC84b40c6cAE29',
  '0x04FDae9CAe5E7F566b0A4A61D26257140DCe3408',
  '0xbf81B64b5003BCff4e91aA1d48b09aE53E106719',
  '0xA0bDe79A66eC9444CE36F798E6AE21D3dE6d612A',
  '0x708660cEa3c7f33074045Fe158dC21B09D8F1Ec7',
  '0x88a9De7780b8D869a21Dd4e9e60C58822E484A6C',
  '0xEDb44916610438152B183851E66f1943EC7255F4',
  '0x07703952dE896019Ea45dB562E7ebf04A34CDa3c',
  '0xd5d01b9027582102A3b8D066B93A6e22446C5047',
  '0x124fcfb1976396E104beB5FC4823653855CAfdc7',
  '0xC08E4CFaf5B6361F2531533F39A2Cd34014ED5bA',
  '0xC64315aDc3Af4Dd6aD32Ff74Be1849c3f4165C4e',
  '0x55b63BDCE941c7B5c6BF7397E5b64DD6640bb6b4',
  '0xC96aBEd552E1d9F35224b79B743d67B467E67414',
  '0x19737B618dB33aCDf11CcC7168811a72cDD11252',
  '0x26c30D431Be6F43270d3E01aFcf6A0aB03a1Af74',
  '0xAB9563bf12ADA7b0E424007759133B12b9cDe68E',
  '0xdc937Cc704F33A3857CdDF0BF841C31f54709E0d',
  '0x6D9057f9d0c033319746F77a1ac9207293Ac8D57',
  '0xa3B95578799B35808673cD2667820Ca0CAF1Dfb6',
  '0xBd7343Bc66B277fDfe400D9b56d1E4E4982C977c',
  '0x82b385fEc4F6AAE27c5800510c212b458289f714',
  '0x0bc97860898e22F273E6C2892B588d2df3115CB0',
  '0x9719FD29e0de89BA7a2B874215e65E1402C610cb',
  '0xfD86d4b5C8a5Fe268c940053396fd9667347A3B4',
  '0x0Dbd0c7467574a2640eC4aAd519640Fca0DD6F04',
  '0x82C2f39bD09c6b3ea3B154f36f0285B7cd881861',
  '0x839dc4C4B21d6D9A7BAF749B8441486362E07E43',
  '0xc40E216e42a4c7E71A5F00Eddf101d6f50523723',
  '0x446529a3ED3a49aA615f708Ad4BFF2023169893d',
  '0xc2dEE52a16443d428F4A23Ef3383EBFf2b2be6C9',
  '0x2A41bBc4a1134Fe6b3952B66D37155a3d067BAf8',
  '0xc792b6367fAf20B26D479d6D23D88E975F7c8334',
  '0x858cc497Be1158b0F3DDfc3c82e2C83BEF9ceA10',
  '0x056eA0415529107D3de1f0BE790C677b70710773',
  '0xF775e263CC81dCe25de3b654035EbBF0262367A2',
  '0x79155da4906753C5e467699D4e9331307Fe2619B',
  '0x320aBb912FE44F831D3bfD696862148195E98BDA',
  '0xcA0d0080e4930b9a9f34c49e1BD08392D4d8750F',
  '0x51403EfF7ae818fDC9635c5B4a0419bE6cEd2B81',
  '0x7bd34b3f75BD4101317166E2d3F32Ce7B1835558',
  '0x90D1E0457DF70F72a89B9aF1F34F9c89bc350755',
  '0xa6a360D5337C6Acb1951D58149C272EdD404009b',
  '0xD8Aa331735495B93940286f8a45AfE61CA1369bD',
  '0x7a2bB604233D9e88277156cea65c3bEbB6251E33',
  '0xA5253cc99c400dE1F4A9837146D32DBbaDCBE2Fb',
  '0x18c3Dcc4Ef7107fECA45fB438b894CB1e53b0191',
  '0xFFbaadcCbad7dc22fABe2386183358895f1fe54b',
  '0x5B8Da1dcAa1f2B447E92510F85bBB7090ADC40b6',
  '0x74AF60371caAfD8df34b1030dB179632e8da34E9',
  '0xf090D4c0aaD2D6aa65Dc5Fe6962c3e089089700c',
  '0x9857A3A3b7115CF58a32f35FcfFE0DfAeB55F2bF',
  '0x8671cd22bcab0e999e19B0A3190CE880b681F000',
  '0x09f1c3AF992c7D754cFABB22d5ED4bC8fbeF639a',
  '0x06bfe7208DA0811bE795f6D057CFD12275E3b2BB',
  '0xB424e3dBf7483913D9824e86d70990D11CC07ce3',
  '0x820cD36941BFd2F0FD4A30b3293f22ea687092A1',
  '0x9BDCa4A12cdbc1D74B01F1b870d12166C8A0c9e2',
  ],
}

const HYPEREVM = {
  hedged: '0x269ECaEaE9dbC37B9d2cb643Deec89394d9E07DD', // hedged HYPE-USDC vault
  hedgedLens: '0x455F0895eb03a806d9F21638D96b8aBCAd32F5CE', // reads the hedged vault's holdings in one call
  whype: '0x5555555555555555555555555555555555555555',
  usdc: '0xb88339CB7199b77E23DB6E890353E22632Ba630f',
  kntq: '0x000000000000780555bD0BCA3791f89f9542c2d6',
  skntq: '0x696238e0Ca31c94e24ca4CBe7921754E172E4d0F',
  kntqVaults: ['0xD63b79153f6cA98d5cDfD8385516a0711f7F82Ea', '0x3DE32a31484240d01f8d114bcCC570d90bc95AAb'], // sKNTQ staking, current and replaced
  // HyperVault clones (one Project X / HyperSwap v3 pool each, a main and an alt range).
  hyperVaults: [
  '0x6811a67Af82E2fCeF6c517F8e88082F3A49A42cA',
  '0x215bb8b42A49541cA2FCDd7830C579ACA9bF2212',
  '0x3859b1875ee8e30B57060c2116f82ECC7260B831',
  '0x27d6b4202712bE40f49C8cB2a59F149927Cf3838',
  '0xe3Dd67B672f3Eb7637Ee804f7251691BA6cDb7c2',
  '0x30838b123F1F516246F0da6E9F92C704DA43941A',
  '0xC97838C38B809f3Cc0EEafc307Bf638B986FC894',
  '0xE2cFC770B587aA0482B851f446e3Ca90d291eD59',
  '0x61A06Cb661cE1253DBE233C9745eE4f472EE5294',
  '0x8Aa8938DE65F5b28f2a720B97fD574eA718FEB12',
  '0x6c4Cc014d35F5bBAC53D65711349EF398CccE0b8',
  '0x48cC29c8d499Dcf526A681363016066930F08963',
  '0x56ab71d08f8F928821d7224f81628E9293369a50',
  '0xaFf5Db79879AA1266e0B0333c87e3A41E5db19D4',
  '0xF5490d116DDB642397E40AaDf02ae9002CdE273d',
  '0x82152684aC41E041E6b4Bf6B780957543C920709',
  '0xA933d4272dfe922bEbFFF2143659bd39B9df829e',
  '0x8e468bE18Ea60cb080cC2B9A9E5caD484de8cD50',
  '0xA4451fb9339476BA9310bE2484ccf898A91cC50B',
  ],
}

const POOL_KEY = '(address currency0, address currency1, uint24 fee, int24 tickSpacing, address hooks)'
const abi = {
  token0: 'address:token0',
  token1: 'address:token1',
  balances: 'function balances() view returns (uint256 total0, uint256 total1)',
  asset: 'address:asset',
  totalAssets: 'uint256:totalAssets',
  convertToAssets: 'function convertToAssets(uint256) view returns (uint256)',
  holdings: 'function holdings() view returns (address[] tokens, uint256[] amounts, uint256[] worth)',
  tokenCount: 'uint256:tokenCount',
  tokens: 'function tokens(uint256) view returns (address)',
  positionCount: 'uint256:positionCount',
  positionAt: `function positionAt(uint256) view returns (${POOL_KEY} key, int24 tickLower, int24 tickUpper)`,
  getSlot0: 'function getSlot0(bytes32 poolId) view returns (uint160 sqrtPriceX96, int24 tick, uint24 protocolFee, uint24 lpFee)',
  getPositionInfo: 'function getPositionInfo(bytes32 poolId, address owner, int24 tickLower, int24 tickUpper, bytes32 salt) view returns (uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128)',
  hvState: 'function state() view returns ((address pool, address token0, address token1, address feeRecipient, int24 tickSpacing, uint24 poolFee, int24 mainWidth, int24 altWidth, (int24 lower, int24 upper, uint128 liquidity) main, (int24 lower, int24 upper, uint128 liquidity) alt, uint256 totalFees0, uint256 totalFees1))',
  v3Slot0: 'function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16, uint16, uint16, uint8, bool)',
  hedgedState: 'function state(address vault) view returns ((uint256 totalValue, uint256 totalSupply, uint256 oraclePx, uint160 poolSqrtPriceX96, int24 poolTick, int24 lower, int24 upper, uint256 positionAsset, uint256 positionUsdc, uint256 idleAsset, uint256 idleUsdc, int256 perpValue, uint256 spotUsdc, int256 shortSz, uint256 targetSz, uint256 marginBpsNow, uint256 owedTotal, bool priceInLine))',
}

// ---------------------------------------------------------------------------------------------------------------
// Concentrated-liquidity math (Uniswap TickMath / LiquidityAmounts, BigInt, rounding down)
// ---------------------------------------------------------------------------------------------------------------

const Q96 = 1n << 96n
const MAX_UINT256 = (1n << 256n) - 1n
const TICK_RATIOS = [
  0xfff97272373d413259a46990580e213an, 0xfff2e50f5f656932ef12357cf3c7fdccn, 0xffe5caca7e10e4e61c3624eaa0941cd0n,
  0xffcb9843d60f6159c9db58835c926644n, 0xff973b41fa98c081472e6896dfb254c0n, 0xff2ea16466c96a3843ec78b326b52861n,
  0xfe5dee046a99a2a811c461f1969c3053n, 0xfcbe86c7900a88aedcffc83b479aa3a4n, 0xf987a7253ac413176f2b074cf7815e54n,
  0xf3392b0822b70005940c7a398e4b70f3n, 0xe7159475a2c29b7443b29c7fa6e889d9n, 0xd097f3bdfd2022b8845ad8f792aa5825n,
  0xa9f746462d870fdf8a65dc1f90e061e5n, 0x70d869a156d2a1b890bb3df62baf32f7n, 0x31be135f97d08fd981231505542fcfa6n,
  0x9aa508b5b7a84e1c677de54f3e99bc9n, 0x5d6af8dedb81196699c329225ee604n, 0x2216e584f5fa1ea926041bedfe98n,
  0x48a170391f7dc42444e8fa2n,
]

function sqrtRatioAtTick(tick) {
  tick = Number(tick)
  const absTick = BigInt(Math.abs(tick))
  if (absTick > 887272n) throw new Error('tick out of range: ' + tick)
  let ratio = (absTick & 1n) !== 0n ? 0xfffcb933bd6fad37aa2d162d1a594001n : 0x100000000000000000000000000000000n
  for (let i = 0; i < TICK_RATIOS.length; i++)
    if ((absTick & (1n << BigInt(i + 1))) !== 0n) ratio = (ratio * TICK_RATIOS[i]) >> 128n
  if (tick > 0) ratio = MAX_UINT256 / ratio
  return (ratio >> 32n) + (ratio % (1n << 32n) === 0n ? 0n : 1n)
}

// Token amounts held by `liquidity` between `tickLower` and `tickUpper` at sqrt price `sqrtP` (Q96).
function amountsForLiquidity(sqrtP, tickLower, tickUpper, liquidity) {
  const L = BigInt(liquidity)
  if (L === 0n) return [0n, 0n]
  const p = BigInt(sqrtP)
  const a = sqrtRatioAtTick(tickLower)
  const b = sqrtRatioAtTick(tickUpper)
  const amount0 = (lo, hi) => (L * Q96 * (hi - lo)) / hi / lo
  const amount1 = (lo, hi) => (L * (hi - lo)) / Q96
  if (p <= a) return [amount0(a, b), 0n]
  if (p >= b) return [0n, amount1(a, b)]
  return [amount0(p, b), amount1(a, p)]
}

// ---------------------------------------------------------------------------------------------------------------
// Elysium
// ---------------------------------------------------------------------------------------------------------------

const { ethers } = require('ethers')
const NATIVE = '0x0000000000000000000000000000000000000000'

function v4PoolId(key) {
  return ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(
    ['address', 'address', 'uint24', 'int24', 'address'],
    [key.currency0, key.currency1, key.fee, key.tickSpacing, key.hooks],
  ))
}

// Native HYPE in a v4 pool is currency 0x0; count it as WHYPE.
const elysiumToken = (t) => (t.toLowerCase() === NATIVE ? ELYSIUM.whype : t)

async function liquidityVaults(api) {
  const vaults = ELYSIUM.liquidityVaults
  const [t0, t1, bals] = await Promise.all([
    api.multiCall({ abi: abi.token0, calls: vaults }),
    api.multiCall({ abi: abi.token1, calls: vaults }),
    api.multiCall({ abi: abi.balances, calls: vaults }),
  ])
  bals.forEach((b, i) => {
    api.add(t0[i], b.total0)
    api.add(t1[i], b.total1)
  })
}

async function xlpVault(api) {
  const vault = ELYSIUM.xlp
  // Idle tokens: the asset (USDC, includes deposits waiting to settle and claims not yet collected) and every
  // token the vault trades, plus any native HYPE.
  const [asset, tokenCount, positionCount] = await Promise.all([
    api.call({ abi: abi.asset, target: vault }),
    api.call({ abi: abi.tokenCount, target: vault }),
    api.call({ abi: abi.positionCount, target: vault }),
  ])
  const tokens = await api.multiCall({ abi: abi.tokens, target: vault, calls: [...Array(Number(tokenCount)).keys()] })
  const seen = new Set()
  const owned = [asset, ...tokens].filter((t) => !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase()))
  const balances = await api.multiCall({ abi: 'erc20:balanceOf', calls: owned.map((t) => ({ target: t, params: [vault] })) })
  owned.forEach((t, i) => api.add(t, balances[i]))
  const native = await api.provider.getBalance(vault, api.block)
  api.add(ELYSIUM.whype, native.toString())

  // Uniswap v4 positions, valued at each pool's own price (fees not yet collected left out).
  const positions = await api.multiCall({ abi: abi.positionAt, target: vault, calls: [...Array(Number(positionCount)).keys()] })
  if (!positions.length) return
  const ids = positions.map((p) => v4PoolId(p.key))
  const [slots, infos] = await Promise.all([
    api.multiCall({ abi: abi.getSlot0, target: ELYSIUM.stateView, calls: ids }),
    api.multiCall({
      abi: abi.getPositionInfo, target: ELYSIUM.stateView,
      calls: positions.map((p, i) => ({ params: [ids[i], vault, p.tickLower, p.tickUpper, ethers.ZeroHash] })),
    }),
  ])
  positions.forEach((p, i) => {
    const [a0, a1] = amountsForLiquidity(slots[i].sqrtPriceX96, p.tickLower, p.tickUpper, infos[i].liquidity)
    api.add(elysiumToken(p.key.currency0), a0.toString())
    api.add(elysiumToken(p.key.currency1), a1.toString())
  })
}

async function stakingAndIndex(api) {
  // liquidHYPE: an ERC-4626 vault of kHYPE (totalAssets already leaves out the fees owed).
  const [asset, assets] = await Promise.all([
    api.call({ abi: abi.asset, target: ELYSIUM.liquidHype }),
    api.call({ abi: abi.totalAssets, target: ELYSIUM.liquidHype }),
  ])
  api.add(asset, assets)

  // Elysium50: every coin it holds, and its HYPE (as WHYPE).
  const holdings = await api.multiCall({ abi: abi.holdings, calls: ELYSIUM.elysium50, permitFailure: true })
  holdings.forEach((h) => { if (h) api.add(h.tokens, h.amounts) })
}

async function elysiumTvl(api) {
  await Promise.all([liquidityVaults(api), xlpVault(api), stakingAndIndex(api)])
}

// ---------------------------------------------------------------------------------------------------------------
// HyperEVM
// ---------------------------------------------------------------------------------------------------------------

async function hyperVaults(api) {
  const vaults = HYPEREVM.hyperVaults
  const states = await api.multiCall({ abi: abi.hvState, calls: vaults })
  const pools = states.map((s) => s.pool)
  const slots = await api.multiCall({ abi: abi.v3Slot0, calls: pools })
  // Idle tokens in each vault.
  const idle = await api.multiCall({
    abi: 'erc20:balanceOf',
    calls: states.flatMap((s, i) => [{ target: s.token0, params: [vaults[i]] }, { target: s.token1, params: [vaults[i]] }]),
  })
  states.forEach((s, i) => {
    api.add(s.token0, idle[2 * i])
    api.add(s.token1, idle[2 * i + 1])
    for (const r of [s.main, s.alt]) {
      const [a0, a1] = amountsForLiquidity(slots[i].sqrtPriceX96, r.lower, r.upper, r.liquidity)
      api.add(s.token0, a0.toString())
      api.add(s.token1, a1.toString())
    }
  })
}

async function hyperTvl(api) {
  await hyperVaults(api)

  // Hedged vault, as token amounts (no oracle valuation): WHYPE in its pool range and idle; USDC in its pool range,
  // idle, on its HyperCore spot side and as its HyperCore perp account value (the margin of its short), less the
  // USDC it owes to withdrawals already asked for.
  const h = await api.call({ abi: abi.hedgedState, target: HYPEREVM.hedgedLens, params: [HYPEREVM.hedged] })
  api.add(HYPEREVM.whype, (BigInt(h.positionAsset) + BigInt(h.idleAsset)).toString())
  const perp = BigInt(h.perpValue) > 0n ? BigInt(h.perpValue) : 0n
  const usdc = BigInt(h.positionUsdc) + BigInt(h.idleUsdc) + BigInt(h.spotUsdc) + perp - BigInt(h.owedTotal)
  if (usdc > 0n) api.add(HYPEREVM.usdc, usdc.toString())

  // KNTQ staking vaults hold sKNTQ; count them as the KNTQ they redeem for.
  const assets = await api.multiCall({ abi: abi.totalAssets, calls: HYPEREVM.kntqVaults, permitFailure: true })
  const skntq = assets.reduce((sum, a) => sum + BigInt(a ?? 0), 0n)
  if (skntq > 0n) {
    const kntq = await api.call({ abi: abi.convertToAssets, target: HYPEREVM.skntq, params: [skntq.toString()] })
    api.add(HYPEREVM.kntq, kntq)
  }
}

module.exports = {
  doublecounted: true,
  methodology:
    'TVL is everything held by Xtrahype vaults, read on-chain: the liquidity vaults on Elysium (their Uniswap v4 ranges plus idle tokens), ' +
    'the XLP vault (idle tokens plus its Uniswap v4 positions at pool prices), the liquidHYPE and KNTQ staking vaults, the Elysium50 index, ' +
    'the HyperEVM liquidity vaults (v3 ranges plus idle tokens) and the hedged HYPE-USDC vault. Uncollected trading fees are left out. ' +
    'The tokens sit in other DEXs\' pools, so this TVL is double counted with them.',
  elysium: { tvl: elysiumTvl },
  hyperliquid: { tvl: hyperTvl },
}
