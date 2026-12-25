const { sumTokensExport } = require('../helper/sumTokens')

const vault = 'canborsa-vault-1::122056522877d74ffc2938195dfea95c1bea9bd9174968a81294591429d6a5cdc49d'

module.exports = {
  timetravel: false,
  canton: { tvl: sumTokensExport({ owners: [vault] }) },
  methodology: 'TVL is the Canton Coin (CC) held by the Canborsa custody party on Canton Network, where user deposits are kept. Other assets and deposits on other chains are not included.',
}
