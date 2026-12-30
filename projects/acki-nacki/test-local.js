const assert = require('assert')
const fs = require('fs')
const path = require('path')
const { parseBoc } = require('../helper/chain/venom')
const {
  findAccumulatorStorage,
  getNacklInfo,
  getOwedUsdcBase,
  getRedeemableUsdc,
} = require('../helper/chain/ackinacki')

const fixtureDir = path.join(__dirname, 'fixtures')
const metadata = JSON.parse(fs.readFileSync(path.join(fixtureDir, 'accumulator.meta.json')))
const boc = fs.readFileSync(path.join(fixtureDir, 'accumulator.boc')).toString('base64')
const storage = findAccumulatorStorage(parseBoc(boc))
const nacklInfo = getNacklInfo(storage, metadata.state_timestamp)

assert.equal(storage._usdcBalance.toString(), metadata.expected.usdcBalanceMicro)
assert.equal(storage._nacklBurned.toString(), metadata.expected.nacklBurnedNano)
assert.equal(getOwedUsdcBase(storage).toString(), metadata.expected.owedUsdcMicro)
assert.equal(getRedeemableUsdc(storage), metadata.expected.redeemableUsdc)
assert.equal(nacklInfo.supply.toString(), metadata.expected.emittedNacklNano)

console.log('Acki Nacki local fixture test passed')
