
const { get } = require('../helper/http')

const API_URL = 'https://api.icpswap.com/info/global/protocol/d1'
const PAGE_SIZE = 365
const MAX_LIVE_SNAPSHOT_AGE_MS = 36 * 60 * 60 * 1000

module.exports = {
  misrepresentedTokens: true,
  icp: { tvl },
}

async function tvl(api) {
  const targetMs = (api.timestamp ?? Math.floor(Date.now() / 1000)) * 1000
  let page = 1
  let latest
  let candidate

  while (true) {
    const { data } = await get(`${API_URL}?page=${page}&limit=${PAGE_SIZE}`)
    const content = data?.content ?? []
    if (!content.length) break

    for (const snapshot of content) {
      const snapshotTime = Number(snapshot.snapshotTime)
      if (!Number.isFinite(snapshotTime)) continue
      if (!latest || snapshotTime > latest.snapshotTime) latest = { snapshot, snapshotTime }
      if (snapshotTime <= targetMs && (!candidate || snapshotTime > candidate.snapshotTime)) {
        candidate = { snapshot, snapshotTime }
      }
    }

    const oldest = Number(content[content.length - 1].snapshotTime)
    if (oldest <= targetMs || content.length < PAGE_SIZE) break
    page++
  }

  if (!candidate) throw new Error(`ICPSwap: no TVL snapshot on or before ${new Date(targetMs).toISOString()}`)
  if (candidate.snapshotTime === latest.snapshotTime && Date.now() - latest.snapshotTime > MAX_LIVE_SNAPSHOT_AGE_MS) {
    throw new Error(`ICPSwap: latest TVL snapshot is stale (${new Date(latest.snapshotTime).toISOString()})`)
  }

  const tvlUSD = Number(candidate.snapshot.tvlUSD)
  if (!Number.isFinite(tvlUSD) || tvlUSD <= 0) {
    throw new Error(`ICPSwap: invalid TVL snapshot at ${new Date(candidate.snapshotTime).toISOString()}`)
  }

  api.addCGToken('tether', tvlUSD)
}
