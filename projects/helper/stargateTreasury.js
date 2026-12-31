const ADDRESSES = require('./coreAssets.json')
const { nullAddress, treasuryExports } = require('./treasury')

const ZRO = '0x6985884C4392D348587B19cb9eAAf157F13271cd' // same address on every chain below
const ZRO_BUYBACK_WALLET = '0x6ac55e733dff03a54251670df0667774e8f7d28f' // https://layerzero.foundation/zro-buybacks

// Stargate DAO multisigs, owned by LayerZero Foundation since the DAO approved the acquisition on 2025-08-23
const walletConfig = {
  ethereum: {
    tokens: [
      nullAddress,
      ADDRESSES.ethereum.USDC,
      "0x6c3F90f043a72FA612cbac8115EE7e52BDe6E490", // 3CRV DAI/USDC/USDT
      "0x73968b9a57c6E53d41345FD57a6E6ae27d6CDB2F", // SDT
      ADDRESSES.ethereum.cvxCRV,
      ADDRESSES.ethereum.SAFE,
      "0xFCc5c47bE19d06BF83eB04298b026F81069ff65b", // yCRV
      "0x616e8BfA43F920657B3497DBf40D6b1A02D4608d", // auraBAl
      "0xA13a9247ea42D743238089903570127DdA72fE44", // bb-a-USD
      ADDRESSES.ethereum.cvxFXS,
      "0x3175Df0976dFA876431C2E9eE6Bc45b65d3473CC", // crvFRAX
      "0x5af15DA84A4a6EDf2d9FA6720De921E1026E37b7", // sdFRAX3CRV-f
      "0x7f50786A0b15723D741727882ee99a0BF34e3466", // sdCRV-gauge
    ],
    ownTokens: [
      "0xAf5191B0De278C7286d6C7CC6ab6BB8A73bA2Cd6", // STG
      "0x341bb10D8f5947f3066502DC8125d9b8949FD3D6", // yvCurve-STG-USDC
      "0x9de1c3D446237ab9BaFF74127eb4F303802a2683", // STG/FRAXBP-f
      "0x95d16646311fDe101Eb9F897fE06AC881B7Db802", // STGUSDC-f-gauge
      "0xaa8D332531B5B953938AA412730e7536178b4783", // aura50STG-50bb-a-USD-vault
      "0x6cCA86CC27EB8c7C2d10B0672FE392CFC88e62ff", // STG-USDC Cake-LP
      "0xA89B9c336764c9Ae5f64Bc19688601341974bc22", // sdSTGUSDC-f-gauge
    ],
    owners: ["0x65bb797c2B9830d891D87288F029ed8dACc19705"],
  },
  bsc: {
    tokens: [
      nullAddress,
      ADDRESSES.bsc.USDT,
    ],
    ownTokens: [
      "0xBCEA09e9e882eC2Bb6dCE07c4e6669968846CaBD", // STG-BUSD Cake-LP
      "0xB0D502E938ed5f4df2E681fE6E419ff29631d62b", // STG
    ],
    owners: ["0x6e690075eedBC52244Dd4822D9F7887d4f27442F"],
  },
  avax: {
    tokens: [
      nullAddress,
      ADDRESSES.avax.USDC,
    ],
    ownTokens: [
      ADDRESSES.fuse.WETH_3, // STG
      "0x330f77BdA60D8daB14d2bb4F6248251443722009", // STG-USDC JLP
    ],
    owners: ["0x2B065946d41ADf43BBc3BaF8118ae94Ed19D7A40"],
  },
  polygon: {
    tokens: [
      nullAddress,
      ADDRESSES.polygon.USDC,
      "0x9E2d266D6c90F6C0D80a88159b15958f7135B8Af", // SSX
    ],
    ownTokens: [
      ADDRESSES.fuse.WETH_3, // STG
      "0xA34Ec05DA1E4287FA351c74469189345990a3F0C", // STG-USDC SLP
    ],
    owners: ["0x47290DE56E71DC6f46C26e50776fe86cc8b21656"],
  },
  arbitrum: {
    owners: ["0x9CD50907aeb5D16F29Bddf7e1aBb10018Ee8717d"],
    tokens: [
      nullAddress,
      ADDRESSES.arbitrum.USDC,
    ],
    ownTokens: [
      "0x6694340fc020c5E6B96567843da2df01b2CE1eb6", // STG
      "0x3a4c6D2404b5eb14915041e01F63200a82f4a343", // 50STG-50USDC
    ],
  },
  optimism: {
    owners: ["0x392AC17A9028515a3bFA6CCe51F8b70306C6bd43"],
    tokens: [
      nullAddress,
      ADDRESSES.optimism.OP,
      ADDRESSES.optimism.USDC,
    ],
    ownTokens: [
      "0x296F55F8Fb28E498B858d0BcDA06D955B2Cb3f97", // STG
      "0xec376c3856a4232bB6Ed9752d29402DDCD09A9A3", // STG/USDC RAKIS-5
      "0xE7D2E422098D8b3AF11695A734d347563ae160Cb", // bb-STG-USD-gauge
    ],
    resolveUniV3: true,
  },
  fantom: {
    owners: ["0x2351BBCb7cF7Ee9D18AF2Be0d106BFc5D47A9E85"],
    tokens: [
      nullAddress,
      "0x04068da6c83afcfa0e13ba15a6696662335d5b75",
    ],
    ownTokens: [
      ADDRESSES.fuse.WETH_3, // STG
      "0x0a80C53AfC6DE9dfB2017781436BfE5090F4aCB4", // STG-USDC spLP
    ],
  },
  metis: {
    owners: ["0x90c3DFD4Ea593336DBB9F925f73413e6EE84c90E"],
    tokens: [
      ADDRESSES.metis.Metis,
    ],
    ownTokens: [],
  },
}

// v1: router, and the gas token wrapper (SGETH) used by the V1 ETH pool. v2: pools, same as projects/stargatefinance-v2
const poolConfig = {
  ethereum: {
    router: '0x8731d54E9D02c286767d56ac03e8037C07e01e98',
    sgETH: '0x72E2F4830b9E45d52F80aC08CB2bEC0FeF72eD9c',
    v2Pools: [
      '0x77b2043768d28E9C9aB44E1aBfC95944bcE57931', // ETH
      '0xc026395860Db2d07ee33e05fE50ed7bD583189C7', // USDC
      '0x933597a323Eb81cAe705C5bC29985172fd5A3973', // USDT
      '0xcDafB1b2dB43f366E48e6F614b8DCCBFeeFEEcD3', // METIS
      '0x268Ca24DAefF1FaC2ed883c598200CcbB79E931D', // mETH
      '0x783129E4d7bA0Af0C896c239E57C06DF379aAE8c', // EURC
    ],
  },
  bsc: {
    router: '0x4a364f8c717cAAD9A442737Eb7b8A55cc6cf18D8',
    v2Pools: [
      '0x138EB30f73BC423c6455C53df6D89CB01d9eBc63', // USDT
      '0x962Bd449E630b0d928f308Ce63f1A21F02576057', // USDC
    ],
  },
  avax: {
    router: '0x45A01E4e04F14f7A4a6702c74187c5F6222033cd',
    v2Pools: [
      '0x5634c4a5FEd09819E3c46D86A965Dd9447d86e47', // USDC
      '0x12dC9256Acc9895B076f6638D628382881e62CeE', // USDt
    ],
  },
  polygon: {
    router: '0x45A01E4e04F14f7A4a6702c74187c5F6222033cd',
    v2Pools: [
      '0x9Aa02D4Fae7F58b8E8f34c66E756cC734DAc7fe4', // USDC
      '0xd47b03ee6d86Cf251ee7860FB2ACf9f91B9fD4d7', // USDT
    ],
  },
  arbitrum: {
    router: '0x53Bf833A5d6c4ddA888F69c22C88C9f356a41614',
    sgETH: '0x82CbeCF39bEe528B5476FE6d1550af59a9dB6Fc0',
    v2Pools: [
      '0xA45B5130f36CDcA45667738e2a258AB09f4A5f7F', // ETH
      '0xe8CDF27AcD73a434D661C84887215F7598e7d0d3', // USDC
      '0xcE8CcA271Ebc0533920C83d39F417ED6A0abB7D0', // USDT
    ],
  },
  optimism: {
    router: '0xB0D502E938ed5f4df2E681fE6E419ff29631d62b',
    sgETH: '0xb69c8CBCD90A39D8D3d3ccf0a3E968511C3856A0',
    v2Pools: [
      '0xe8CDF27AcD73a434D661C84887215F7598e7d0d3', // ETH
      '0xcE8CcA271Ebc0533920C83d39F417ED6A0abB7D0', // USDC
      '0x19cFCE47eD54a88614648DC3f19A5980097007dD', // USDT
    ],
  },
  fantom: { router: '0xAf5191B0De278C7286d6C7CC6ab6BB8A73bA2Cd6' },
  metis: {
    router: ADDRESSES.fuse.WETH_3, // 0x2F6F07CDcf3588944Bf4C42aC74ff24bF56e7590
    v2Pools: [
      '0xD9050e7043102a0391F81462a3916326F86331F0',
      '0x36ed193dc7160D3858EC250e69D12B03Ca087D08',
      '0x4dCBFC0249e8d5032F89D6461218a9D2eFff5125',
    ],
  },
}

const balancesOf = (api, tokens, owner) => api.multiCall({ abi: 'erc20:balanceOf', calls: tokens.map(target => ({ target, params: owner })), permitFailure: true })

// V1 LP tokens (S*) are the pool contracts, worth amount * totalLiquidity / totalSupply
async function addV1Positions(api, { router, sgETH = '' }, owner) {
  const factory = await api.call({ abi: 'address:factory', target: router, permitFailure: true })
  if (!factory) return; // not deployed yet
  const pools = await api.fetchList({ lengthAbi: 'uint256:allPoolsLength', itemAbi: 'function allPools(uint256) view returns (address)', target: factory })
  const [balances, tokens, liquidity, supplies, rates] = await Promise.all([
    balancesOf(api, pools, owner),
    ...['address:token', 'uint256:totalLiquidity', 'uint256:totalSupply', 'uint256:convertRate'].map(abi => api.multiCall({ abi, calls: pools })),
  ])
  pools.forEach((pool, i) => {
    api.removeTokenBalance(pool) // drop the LP token if token discovery picked it up
    if (!+balances[i] || !+supplies[i]) return;
    const amount = BigInt(balances[i]) * BigInt(liquidity[i]) / BigInt(supplies[i]) * BigInt(rates[i])
    const token = tokens[i].toLowerCase() === sgETH.toLowerCase() ? nullAddress : tokens[i]
    api.add(token, amount.toString())
  })
}

// V2 LP tokens are redeemable 1:1 for the pool token
async function addV2Positions(api, { v2Pools = [] }, owner) {
  const lpTokens = await api.multiCall({ abi: 'address:lpToken', calls: v2Pools, permitFailure: true })
  const pools = v2Pools.map((pool, i) => ({ pool, lpToken: lpTokens[i] })).filter(i => i.lpToken) // skip pools not deployed yet
  const [tokens, balances] = await Promise.all([
    api.multiCall({ abi: 'address:token', calls: pools.map(i => i.pool) }),
    balancesOf(api, pools.map(i => i.lpToken), owner),
  ])
  pools.forEach(({ lpToken }, i) => {
    api.removeTokenBalance(lpToken)
    api.add(tokens[i], balances[i] ?? 0)
  })
}

function stargateTreasuryExports(config) {
  const exportObj = treasuryExports(config)
  Object.keys(config).forEach(chain => {
    const walletTvl = exportObj[chain].tvl
    exportObj[chain].tvl = async (api) => {
      await walletTvl(api)
      for (const owner of config[chain].owners) {
        await addV1Positions(api, poolConfig[chain], owner)
        await addV2Positions(api, poolConfig[chain], owner)
      }
      return api.getBalances()
    }
  })
  return exportObj
}

module.exports = {
  ZRO,
  ZRO_BUYBACK_WALLET,
  walletConfig,
  stargateTreasuryExports,
}
