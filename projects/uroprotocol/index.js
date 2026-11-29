const ADDRESSES = require('../helper/coreAssets.json')
const { sumTokensExport } = require('../helper/chain/ton')

// One pool per denomination (1, 10, 50, 100 and 1000 TON); each holds only native TON.
const POOLS = [
  'EQD-Ayhzq99f-hdGWeydWU0FHBzgnyge2fuW0uJhWZRrdYpr',
  'EQBMrTW5uDe1EP5zJuNv2ExDpv8q6o4HNC56Y4WY4WF6LSXd',
  'EQBhcdRwxK0mbQAXwRUaDadUNYAtOsd8wwcTL0I55V8JeZGR',
  'EQCoCRr7DuU410_7GTTz5QD5HuwFhudly9OtPlINvZLrWJn-',
  'EQASWmh965jtej6sKPhQVyeOVX9ig3J4jtjN6cUYwQCuWsog',
]

module.exports = {
  methodology: 'TVL is the native TON held by the UroProtocol pool contracts (one per denomination).',
  timetravel: false,
  ton: {
    tvl: sumTokensExport({ owners: POOLS, tokens: [ADDRESSES.null] }),
  },
}
