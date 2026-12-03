const sdk = require('@defillama/sdk')
const ADDRESSES = require('../helper/coreAssets.json')
const { treasuryExports, nullAddress } = require('../helper/treasury')

const COMP = '0xc00e94Cb662C3520282E6f5717214004A7f26888'

// COMP the DAO delegates without giving it away: the governance timelock funds the pool, and the pool holds the COMP in
// one Franchiser contract per delegatee, which it can recall
const FRANCHISER_POOL = '0x27C22c9C6afd30e6b140b94e6EE070ab1FCAf76F'
const FRANCHISER_POOL_BLOCK = 25890631

const getFranchiser = 'function getFranchiser(address) view returns (address)'

async function delegatedComp(api) {
  if (await api.getBlock() < FRANCHISER_POOL_BLOCK) return {}
  const delegatees = await api.call({ abi: 'address[]:activeDelegatees', target: FRANCHISER_POOL })
  const franchisers = await api.multiCall({ abi: getFranchiser, target: FRANCHISER_POOL, calls: delegatees })
  // a delegatee can pass COMP on to one sub-delegatee, who cannot pass it further (INITIAL_MAXIMUM_SUBDELEGATEES = 1,
  // halved at each level), and the pool's recall reaches that COMP too
  const subDelegatees = await api.multiCall({ abi: 'address[]:subDelegatees', calls: franchisers })
  const subCalls = franchisers.flatMap((target, i) => subDelegatees[i].map((params) => ({ target, params })))
  const subFranchisers = await api.multiCall({ abi: getFranchiser, calls: subCalls })
  return api.sumTokens({ owners: [FRANCHISER_POOL, ...franchisers, ...subFranchisers], tokens: [COMP] })
}

const treasury = treasuryExports({
  ethereum: {
    tokens: [
      nullAddress,
      '0xf650C3d88D12dB855b8bf7D11Be6C55A4e07dCC9',
      '0xE41d2489571d322189246DaFA5ebDe1F4699F498',
      '0x39AA39c021dfbaE8faC545936693aC917d5E7563',
      COMP,
      ADDRESSES.ethereum.USDC,
      ADDRESSES.ethereum.WBTC,
      ADDRESSES.ethereum.WETH,
      ADDRESSES.ethereum.UNI,
      ADDRESSES.ethereum.DAI,
    ],
    owners: [
      '0x3d9819210A31b4961b30EF54bE2aeD79B9c9Cd3B',
      '0x2775b1c75658Be0F640272CCb8c72ac986009e38',
      '0x6d903f6003cca6255d85cca4d3b5e5146dc33925',
      '0xDcB34b56842F853A69E86De5A0c22c49d97C130C', // CompoundTreasury, the DAO's on-chain treasury
    ],
    ownTokens: [COMP],
  },
})

treasury.ethereum.ownTokens = sdk.util.sumChainTvls([treasury.ethereum.ownTokens, delegatedComp])

module.exports = treasury
