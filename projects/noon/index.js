const sdk = require('@defillama/sdk')
const { call: starknetCall } = require('../helper/chain/starknet')
const { getObject } = require('../helper/chain/sui')

// Ethereum is the hub: USN is minted there, and sUSN (ERC4626 over USN) holds all the USN backing.
// USN burns on bridge-out; sUSN locks the shares in the sUSN contract itself (Hyperlane and LayerZero lockbox).
const USN = '0xdA67B4284609d2d48e5d10cfAc411572727dc1eD'
const SUSN = '0xE24a3DC889621612422A64E6388927901608B91D'

// sUSN spokes on EVM chains (Hyperlane / LayerZero mint-burn tokens, 18 decimals)
const evmSusn = {
  base: '0x34a2798D47b238A7CbA9D87D49618DEE6C4D999F',
  berachain: '0xdA67B4284609d2d48e5d10cfAc411572727dc1eD',
  hyperliquid: '0x34a2798D47b238A7CbA9D87D49618DEE6C4D999F',
}

const starknetTokens = {
  usn: '0x01e6545cab7ba4ac866768ba5e1bd540893762286ed3fea7f9c02bfa147e135b',
  susn: '0x02411565ef1a14decfbe83d2e987cced918cd752508a3d9c55deb67148d14d17',
}

// LayerZero OFT object of sUSN on Sui; it wraps the TreasuryCap (sUSN on Sui has 6 decimals)
const SUI_SUSN_OFT_OBJECT = '0xab496ed0068cba592901b15cf0192ad366c2634fae3a75eb9632cfa5bdaf567e'
const SUI_SUSN_DECIMALS = 6

// Cairo 1 ABI: u256 decodes to an exact integer string (the Cairo 0 `Uint256` form returns a lossy Number)
const starknetTotalSupplyAbi = {
  name: 'total_supply',
  type: 'function',
  inputs: [],
  outputs: [{ type: 'core::integer::u256' }],
  state_mutability: 'view',
}

// USN value of `shares` sUSN, read on Ethereum at the same timestamp
async function susnToUsn(api, shares) {
  const ethApi = new sdk.ChainApi({ chain: 'ethereum', timestamp: api.timestamp })
  await ethApi.getBlock()
  return ethApi.call({ target: SUSN, abi: 'function convertToAssets(uint256) view returns (uint256)', params: [shares.toString()] })
}

function addUsn(api, amount) {
  api.add(`ethereum:${USN}`, amount, { skipChain: true })
}

async function ethereumTvl(api) {
  const usnSupply = await api.call({ target: USN, abi: 'erc20:totalSupply' })
  const lockedShares = await api.call({ target: SUSN, abi: 'erc20:balanceOf', params: [SUSN] })
  const lockedUsn = await api.call({ target: SUSN, abi: 'function convertToAssets(uint256) view returns (uint256)', params: [lockedShares] })
  api.add(USN, BigInt(usnSupply) - BigInt(lockedUsn))
}

function evmSpokeTvl(chain) {
  return async (api) => {
    const shares = await api.call({ target: evmSusn[chain], abi: 'erc20:totalSupply' })
    addUsn(api, await susnToUsn(api, shares))
  }
}

async function starknetTvl(api) {
  const usnSupply = await starknetCall({ target: starknetTokens.usn, abi: starknetTotalSupplyAbi })
  const susnSupply = await starknetCall({ target: starknetTokens.susn, abi: starknetTotalSupplyAbi })
  addUsn(api, usnSupply)
  addUsn(api, await susnToUsn(api, susnSupply))
}

async function suiTvl(api) {
  const oft = await getObject(SUI_SUSN_OFT_OBJECT)
  const supply = oft.fields.treasury.treasury_cap.total_supply.value
  const shares = BigInt(supply) * 10n ** BigInt(18 - SUI_SUSN_DECIMALS)
  addUsn(api, await susnToUsn(api, shares))
}

module.exports = {
  timetravel: false,
  methodology: "TVL is the USN supply, counted on the chain where it sits. Ethereum: USN total supply minus the USN backing of the sUSN shares locked in the sUSN contract (its bridge lockbox), since those shares are minted on other chains. Base, Berachain, HyperEVM and Sui: sUSN supply on that chain, valued in USN at the Ethereum sUSN exchange rate. Starknet: bridged USN supply (burned on Ethereum when bridged) plus sUSN supply valued in USN. sUSN on chains not listed (deprecated or negligible) is not counted anywhere, so nothing is counted twice.",
  ethereum: { tvl: ethereumTvl },
  base: { tvl: evmSpokeTvl('base') },
  berachain: { tvl: evmSpokeTvl('berachain') },
  hyperliquid: { tvl: evmSpokeTvl('hyperliquid') },
  starknet: { tvl: starknetTvl },
  sui: { tvl: suiTvl },
  tac: { tvl: () => ({}) },
  sophon: { tvl: () => ({}) },
  era: { tvl: () => ({}) },
  hallmarks: [
    ['2025-01-27', "Public Beta"],
    ['2026-11-30', "Sophon chain halted; Sophon deployment deprecated"],
    ['2026-12-04', "TAC deployment deprecated"],
  ]
}
