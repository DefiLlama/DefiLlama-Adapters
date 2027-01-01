const { serumMarketsTvl } = require('./markets')

module.exports = {
  timetravel: false,
  isHeavyProtocol: true,
  solana: { tvl: serumMarketsTvl('openbook'), },
}
