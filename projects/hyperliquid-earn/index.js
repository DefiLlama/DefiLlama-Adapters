const sdk = require('@defillama/sdk')
const { AbiCoder, ZeroAddress } = require('ethers')
const BigNumber = require('bignumber.js')
const { post } = require('../helper/http')

const INFO_API = 'https://api.hyperliquid.xyz/info'
const RESERVE_STATE = '0x0000000000000000000000000000000000000812'
const TOKEN_INFO = '0x000000000000000000000000000000000000080c'
const coder = AbiCoder.defaultAbiCoder()
const reserveType = 'tuple(uint64 borrowYearlyRateBps, uint64 supplyYearlyRateBps, uint64 balance, uint64 utilizationBps, uint64 oraclePx, uint64 ltvBps, uint64 totalSupplied, uint64 totalBorrowed)'
const tokenType = 'tuple(string name, uint64[] spots, uint64 deployerTradingFeeShare, address deployer, address evmContract, uint8 szDecimals, uint8 weiDecimals, int8 evmExtraWeiDecimals)'

const toWei = (amount, decimals) => BigInt(new BigNumber(amount).shiftedBy(decimals).toFixed(0, BigNumber.ROUND_DOWN))

// The precompile reads fail now and then on every RPC at once ("out of gas: gas exhausted during precompiled
// contract execution" / "PrecompileOutOfGas") and answer again shortly after, for the same block. A failed read is
// tried again at the latest block, and if that fails too the figure comes from the info API, which serves the same
// HyperCore reserve state.
async function getReserves(api) {
  const markets = await post(INFO_API, { type: 'allBorrowLendReserveStates' })
  if (!Array.isArray(markets) || !markets.length)
    throw new Error('No Hyperliquid lending reserves returned')

  const provider = sdk.getProvider(api.chain)
  const blockTag = await api.getBlock()
  const read = async (target, token, type) => {
    const data = coder.encode(['uint64'], [token])
    for (const tag of [blockTag, 'latest']) {
      try {
        return coder.decode([type], await provider.call({ to: target, data, blockTag: tag }))[0]
      } catch (e) {
        sdk.log(`hyperliquid-earn: precompile ${target} failed for token ${token} at block ${tag}`)
      }
    }
    return null
  }

  let spotTokens
  const reserves = []
  for (const [token, apiState] of markets) {
    const reserve = await read(RESERVE_STATE, token, reserveType)
    let info = await read(TOKEN_INFO, token, tokenType)

    if (!info) {
      if (!spotTokens) spotTokens = (await post(INFO_API, { type: 'spotMeta' })).tokens
      const meta = spotTokens.find((t) => t.index === token)
      if (!meta) throw new Error(`No token metadata for Hyperliquid token ${token}`)
      info = {
        weiDecimals: meta.weiDecimals,
        evmContract: meta.evmContract?.address ?? ZeroAddress,
        evmExtraWeiDecimals: meta.evmContract?.evm_extra_wei_decimals ?? 0,
      }
    }

    const weiDecimals = Number(info.weiDecimals)
    reserves.push({
      token,
      weiDecimals,
      evmContract: info.evmContract,
      evmExtraWeiDecimals: Number(info.evmExtraWeiDecimals),
      totalSupplied: reserve ? reserve.totalSupplied : toWei(apiState.totalSupplied, weiDecimals),
      totalBorrowed: reserve ? reserve.totalBorrowed : toWei(apiState.totalBorrowed, weiDecimals),
    })
  }
  return reserves
}

// tvl and borrowed of one run share a single read of the reserves
const reservesByRun = {}
function getReservesOnce(api) {
  const key = `${api.timestamp}-${api.block}`
  if (!reservesByRun[key]) {
    reservesByRun[key] = getReserves(api)
    reservesByRun[key].catch(() => delete reservesByRun[key])
  }
  return reservesByRun[key]
}

function getTvl(borrowed = false) {
  return async (api) => {
    const reserves = await getReservesOnce(api)

    for (const { token, weiDecimals, evmContract, evmExtraWeiDecimals, totalSupplied, totalBorrowed } of reserves) {
      const amount = borrowed ? totalBorrowed : totalSupplied - totalBorrowed
      if (amount < 0n) throw new Error(`Negative net supply for Hyperliquid token ${token}`)
      if (amount === 0n) continue

      if (token === 0) {
        api.addCGToken('usd-coin', new BigNumber(amount.toString()).shiftedBy(-weiDecimals).toNumber())
      } else if (token === 150) {
        api.addGasToken(new BigNumber(amount.toString()).shiftedBy(18 - weiDecimals).toFixed(0, BigNumber.ROUND_DOWN))
      } else {
        if (evmContract === ZeroAddress)
          throw new Error(`No EVM token mapping for Hyperliquid token ${token}`)
        api.add(evmContract, new BigNumber(amount.toString()).shiftedBy(evmExtraWeiDecimals).toFixed(0, BigNumber.ROUND_DOWN))
      }
    }
  }
}

module.exports = {
  timetravel: false,
  methodology: 'Reads HyperCore lending reserves through the HyperEVM reserve-state precompile. ' +
    'TVL is total supplied assets, including collateral, minus outstanding borrows; debt is reported separately as borrowed. ' +
    'Includes manual lending and portfolio-margin lending in the same reserves. ' +
    'The info API is used to discover reserve token indices, and as the source of a reserve only when its precompile read fails.',
  hyperliquid: {
    tvl: getTvl(),
    borrowed: getTvl(true),
  },
}
