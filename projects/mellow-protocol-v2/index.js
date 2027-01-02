const { getConfig } = require('../helper/cache');

let _vaultsApiResponse
const EXCLUDED_TYPES = new Set(['core-vault', 'dvv-vault'])

const tvl = async (api) => {
  const chainId = Number(api.chainId)
  if (!_vaultsApiResponse) _vaultsApiResponse = getConfig('mellow-v2', 'https://api.mellow.finance/v1/vaults')
  const vaultsApiResponse = await _vaultsApiResponse;

  const vaults = vaultsApiResponse
    .filter(v => v && !EXCLUDED_TYPES.has(v.type) && Number(v.chain_id) === chainId)
    .map(v => v.address)
  const [assets, totals] = await Promise.all([
    api.multiCall({ calls: vaults, abi: 'address:asset', permitFailure: true }),
    api.multiCall({ calls: vaults, abi: 'uint256:totalAssets', permitFailure: true }),
  ])
  const legacyVaults = []
  vaults.forEach((vault, i) => {
    if (assets[i] && totals[i] != null) {
      api.addToken(assets[i], totals[i])
    } else {
      legacyVaults.push(vault)
    }
  })
  if (legacyVaults.length) {
    const legacyTvls = await api.multiCall({ calls: legacyVaults, abi: 'function underlyingTvl() public view returns (address[] tokens, uint256[] values)', permitFailure: true })
    legacyTvls.forEach((result) => {
      if (!result) return
      api.add(result.tokens, result.values)
    })
  }
}

const chains = ['ethereum', 'bsc', 'fraxtal', 'lisk', 'monad']

module.exports.doublecounted = true

chains.forEach((chain) => {
  module.exports[chain] = { tvl }
})
