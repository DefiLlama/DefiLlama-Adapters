const { PublicKey } = require('@solana/web3.js')
const { getTokenSupplies, getMultipleAccounts, readBigUInt64LE } = require("../helper/solana");

const ySOL_MINT = 'yso11zxLbHA3wBJ9HAtVu6wnesqz9A2qxnhxanasZ4N';
const yUSD_MINT = 'yUSDX7W89jXWn4zzDPLnhykDymSjQSmpaJ8e4fjC1fg';
const TOKEN_MINTS = [ySOL_MINT, yUSD_MINT]

// yAssets with no market price yet: each one's supply is counted in its pool's
// deposit token at the pool's on-chain unstake rate (what one yAsset redeems for).
const RATE_POOLS = [
  { pool: '6C616cLqkzTYm2GYZWmKES3RErXa5X8GLKWLiMP4mj4B', mint: 'yBTC6XygZavxT4x9sz3KrXX3wqrpJTcRDnWwyZbCkae' }, // yBTC (cbBTC)
  { pool: '3jm9AZhs4N9XJopKQS3XZTKGeEmCrQmLamukM79s3VJf', mint: 'yETHedNjsUU9p5HZ9aws3EztWmeca5A5CSCpRR5EKAs' }, // yETH
  { pool: 'FqbftFkj7sKCeHomUgRwF9opMPvrfs7inYw1ig18REao', mint: 'yHYPEHtoVQPmySMqbgnvDeTvUvo4V8LgtkjKJX3Eziw' }, // yHYPE
  { pool: '9pvNV785eDovZgEsnrmjaUBFtr2xEbuTxbbrmpJWMmdC', mint: 'yZECSzEpk4qxsmMWYn6jZhePNE9KC2He3X3Qjh8BkLW' }, // yZEC
]

// Pool account of program synatfE5AvWtbDT9sSvDsF9gmeqR9qeq3FA84bhxWur: discriminator(8) id(8)
// manager(32) oracle(32) stake_token(32) receipt_token(32) stake_rate(8) unstake_rate(8) ...
// Rates are fixed point: 100000 = 1.0.
const STAKE_TOKEN = 80
const RECEIPT_TOKEN = 112
const UNSTAKE_RATE = 152
const RATE_SCALE = 100000n

const readKey = (data, offset) => new PublicKey(data.subarray(offset, offset + 32)).toBase58()

async function tvl(api) {
  await getTokenSupplies(TOKEN_MINTS, { api })

  const accounts = await getMultipleAccounts(RATE_POOLS.map(({ pool }) => pool))
  const supplies = await getTokenSupplies(RATE_POOLS.map(({ mint }) => mint))
  RATE_POOLS.forEach(({ pool, mint }, i) => {
    const data = accounts[i]?.data
    if (!data) throw new Error(`Synatra pool ${pool} not found`)
    if (readKey(data, RECEIPT_TOKEN) !== mint) throw new Error(`Synatra pool ${pool} does not mint ${mint}`)
    const unstakeRate = BigInt(readBigUInt64LE(data, UNSTAKE_RATE))
    api.add(readKey(data, STAKE_TOKEN), (BigInt(supplies[mint]) * unstakeRate / RATE_SCALE).toString())
  })
}

module.exports = {
  doublecounted: true,
  methodology: 'Tracks tvl via number of tokens currently minted for each pool. ySOL and yUSD are valued at their market price; yBTC, yETH, yHYPE and yZEC have no market yet, so their supply is counted in the deposit token at the pool\'s on-chain unstake rate.',
  solana: { tvl, },
}
