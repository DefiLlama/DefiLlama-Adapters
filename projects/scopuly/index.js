const { get } = require('../helper/http');

const utcDay = (timestamp) => new Date(timestamp * 1000).toISOString().slice(0, 10);

async function tvl(api) {
  const response = await get('https://api.scopuly.com/api/liquidity_pools_tvl');
  const rows = response
    .map(({ time, tvl }) => ({ day: utcDay(Number(time) / 1000), tvl }))
    .sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));

  const requestedDay = utcDay(api.timestamp ?? Math.floor(Date.now() / 1000));
  const requestedRow = rows.find((row) => row.day === requestedDay);
  if (requestedRow) return { tether: requestedRow.tvl };

  // The API appends a day's row at 01:01 UTC and revises it afterwards, so a run before that
  // row exists takes the latest published row instead.
  if (requestedDay >= rows[0].day) return { tether: rows[0].tvl };

  throw new Error(`No Scopuly TVL data for ${requestedDay}`);
}

module.exports = {
  timetravel: true,
  misrepresentedTokens: true,
  stellar: { tvl },
}
