
const ADDRESSES = require('../helper/coreAssets.json')
const { ton } = require('@defillama/sdk').chains
const {
  call,
  callAtBlock,
  getBlockAtTimestamp,
  getJettonBalanceAt,
  getTonBalanceAt,
  sumTokens,
} = require("../helper/chain/ton");
const evaaPoolAssets = require("./evaaPoolAssets");

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))
const HISTORICAL_THRESHOLD_SECONDS = 2 * 24 * 60 * 60
const blockCache = new Map()

function isHistorical(api) {
  return Boolean(api?.timestamp) && api.timestamp < Math.floor(Date.now() / 1000) - HISTORICAL_THRESHOLD_SECONDS
}

async function getHistoricalBlock(api) {
  const timestamp = api.timestamp
  if (!blockCache.has(timestamp))
    blockCache.set(timestamp, await getBlockAtTimestamp({ timestamp }))
  return blockCache.get(timestamp)
}

async function borrowed(api) {
  const block = isHistorical(api) ? await getHistoricalBlock(api) : undefined
  for (const poolAssets of Object.values(evaaPoolAssets)) {
    for (const { assetId, address } of poolAssets.assets) {
      let totals
      if (block) {
        try {
          totals = await callAtBlock({
            target: poolAssets.poolAddress,
            abi: 'getAssetTotals',
            params: [["int", assetId]],
            block,
          })
        } catch (e) {
          if (e.exitCode === undefined) throw e
          continue
        }
      } else {
        totals = await call({
          target: poolAssets.poolAddress,
          abi: 'getAssetTotals',
          params: [["int", assetId]]
        })
        await sleep(3000)
      }
      const [_totalSupply, totalBorrow] = totals
      api.add(address, totalBorrow)
    }
  }
}

async function tvl(api) {
  const owners = Object.values(evaaPoolAssets).map(pool => pool.poolAddress);
  if (!isHistorical(api))
    return sumTokens({ owners, api, tokens: [ADDRESSES.null], useTonApiForPrices: true })

  const block = await getHistoricalBlock(api)
  for (const owner of owners) {
    const address = ton.normalizeAddress(owner)
    const tonBalance = await getTonBalanceAt({ address, block })
    if (tonBalance !== '0')
      api.add(ADDRESSES.null, tonBalance)

    const jettons = await ton.getJettonBalances({ address })
    for (const { wallet_address: wallet, jetton } of jettons) {
      if (!wallet?.address)
        continue
      const balance = await getJettonBalanceAt({
        wallet: ton.normalizeAddress(wallet.address),
        block,
      })
      if (balance !== '0')
        api.add(ton.normalizeAddress(jetton.address), balance)
    }
  }
}

module.exports = {
  methodology: 'Counts the supply of EVAA\'s asset pools as TVL.',
  ton: { tvl, borrowed }
}
