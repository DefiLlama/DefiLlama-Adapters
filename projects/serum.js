const { serumMarketsTvl } = require('./openbook/markets')

module.exports = {
  timetravel: false,
  isHeavyProtocol: true,
  hallmarks: [
    ['2022-11-07', "FTX/Alameda collapse"],
    ['2023-04-01', "Move to onchain data"],
  ],
  solana: { tvl: serumMarketsTvl('serum'), },
}
