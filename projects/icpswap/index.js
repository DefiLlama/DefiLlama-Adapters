
const { get } = require('../helper/http')

const PROTOCOL_STATS_URL = 'https://api.icpswap.com/info/global/protocol'
const DAILY_STATS_URL = 'https://api.icpswap.com/info/global/protocol/d1'
const DAILY_PAGE_SIZE = 365
const SECONDS_PER_DAY = 24 * 60 * 60

module.exports = {
  misrepresentedTokens: true,
  icp: { tvl },
}

async function tvl(api) {
  const tvlUSD = await getTvlUSD(api.timestamp)
  api.addCGToken('tether', Number(tvlUSD))
}

async function getTvlUSD(timestamp) {
  const currentDayId = Math.floor(Date.now() / 1000 / SECONDS_PER_DAY)
  const dayId = timestamp ? Math.floor(timestamp / SECONDS_PER_DAY) : currentDayId

  if (dayId < currentDayId)
    return getDailyTvlUSD(dayId)

  const { data } = await get(PROTOCOL_STATS_URL)
  return data.tvlUSD
}

async function getDailyTvlUSD(dayId) {
  for (let page = 1; ; page++) {
    const { data } = await get(`${DAILY_STATS_URL}?page=${page}&limit=${DAILY_PAGE_SIZE}`)
    const snapshot = data.content.find(record => record.dayId === dayId)
    if (snapshot)
      return snapshot.tvlUSD
    if (data.content.length < DAILY_PAGE_SIZE || data.content[data.content.length - 1].dayId < dayId)
      break
  }
  throw new Error(`ICPSwap has no daily TVL snapshot for dayId ${dayId}`)
}
