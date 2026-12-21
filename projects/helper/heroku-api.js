const { readFromElastic } = require('./custom-scripts/sushi-analytics-v2/cache')

function getTvl(project, tvlKey) {
  return async (timestamp) => {
    if (typeof timestamp === "object" && timestamp.timestamp) timestamp = timestamp.timestamp
    const response = await readFromElastic({
      tvlKey,
      timestamp: timestamp * 1000,
      project
    })
    // no record: the custom-scripts job has not written one within 24h of the timestamp
    if (!response) throw new Error(`${project} ${tvlKey}: no custom-scripts record within 24h, the custom-scripts job did not write one`)
    // a record without balances means the script's tvl function returned nothing, which is not the same as a tvl of 0
    if (!response.balances) throw new Error(`${project} ${tvlKey}: the custom-scripts record has no balances`)
    return response.balances
  }
}

function getExports(protocol, chains, exportKeys = []) {
  if (!exportKeys.includes('tvl')) exportKeys.push('tvl')
  const chainTvls = chains.reduce((obj, chain) => {
    obj[chain] = {}
    exportKeys.forEach(key => {
      obj[chain][key] = getTvl(protocol, `${chain}-${key}`)
    })
    return obj
  }, {})

  return chainTvls
}

module.exports = {
  getExports
}

