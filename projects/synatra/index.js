const { getTokenSupplies,} = require("../helper/solana");

const ySOL_MINT = 'yso11zxLbHA3wBJ9HAtVu6wnesqz9A2qxnhxanasZ4N';
const yUSD_MINT = 'yUSDX7W89jXWn4zzDPLnhykDymSjQSmpaJ8e4fjC1fg';
const yBTC_MINT = 'yBTC6XygZavxT4x9sz3KrXX3wqrpJTcRDnWwyZbCkae';
const yETH_MINT = 'yETHedNjsUU9p5HZ9aws3EztWmeca5A5CSCpRR5EKAs';
const yHYPE_MINT = 'yHYPEHtoVQPmySMqbgnvDeTvUvo4V8LgtkjKJX3Eziw';
const yZEC_MINT = 'yZECSzEpk4qxsmMWYn6jZhePNE9KC2He3X3Qjh8BkLW';
const TOKEN_MINTS = [ySOL_MINT, yUSD_MINT, yBTC_MINT, yETH_MINT, yHYPE_MINT, yZEC_MINT]

async function tvl(api) {
  await getTokenSupplies(TOKEN_MINTS, {api  })
}

module.exports = {
  doublecounted: true,
  methodology: 'Tracks tvl via number of tokens currently minted for each pool.',
  solana: { tvl, },
}
