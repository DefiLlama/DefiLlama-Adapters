const { sumUnknownTokens } = require('../helper/unknownTokens')

module.exports = {
  methodology: "Sums the TVL of all Bamms Deployed via the factory",
};

const config = {
  fraxtal: {
    factory: "0x19928170D739139bfbBb6614007F8EEeD17DB0Ba",
  },
};

Object.keys(config).forEach(chain => {
  const { factory } = config[chain]

  async function getBammsAndPairs(api) {
    const bamms = await api.fetchList({ lengthAbi: 'bammsLength', itemAbi: 'bamms', target: factory })
    const pairs = await api.multiCall({ abi: 'address:pair', calls: bamms })
    const token0s = await api.multiCall({ abi: 'address:token0', calls: pairs })
    const token1s = await api.multiCall({ abi: 'address:token1', calls: pairs })
    const reserves = await api.multiCall({ abi: 'function getReserves() view returns (uint112, uint112, uint32)', calls: pairs })
    const bal0s = await api.multiCall({ abi: 'erc20:balanceOf', calls: pairs.map((p, i) => ({ target: token0s[i], params: p })) })
    const bal1s = await api.multiCall({ abi: 'erc20:balanceOf', calls: pairs.map((p, i) => ({ target: token1s[i], params: p })) })
    // Fraxswap pairs can underflow reserve0/reserve1 to uint112(-2) when balance < twammReserve
    const isValidPair = pairs.map((_, i) =>
      BigInt(reserves[i][0]) <= BigInt(bal0s[i]) * 2n &&
      BigInt(reserves[i][1]) <= BigInt(bal1s[i]) * 2n
    )
    const validPairs = pairs.filter((_, i) => isValidPair[i])
    return { bamms, pairs, token0s, token1s, reserves, isValidPair, validPairs }
  }

  module.exports[chain] = {
    tvl: async (api) => {
      const { bamms, pairs, token0s, token1s, isValidPair, validPairs } = await getBammsAndPairs(api)
      const ownerTokens = bamms.map((v, i) => {
        const tokens = [token0s[i], token1s[i]]
        if (isValidPair[i]) tokens.push(pairs[i])
        return [tokens, v]
      })
      return sumUnknownTokens({ api, ownerTokens, useDefaultCoreAssets: true, lps: validPairs })
    },
    borrowed: async (api) => {
      const { bamms, pairs, token0s, token1s, reserves, isValidPair, validPairs } = await getBammsAndPairs(api)
      const sqrtRenteds = await api.multiCall({ abi: 'uint256:sqrtRented', calls: bamms })
      const rentedMultipliers = await api.multiCall({ abi: 'uint256:rentedMultiplier', calls: bamms })

      pairs.forEach((_, i) => {
        if (!isValidPair[i]) return
        const sqrtR = Number(sqrtRenteds[i])
        if (!sqrtR) return
        const r0 = Number(reserves[i][0])
        const r1 = Number(reserves[i][1])
        if (!r0 || !r1) return
        const fraction = sqrtR * Number(rentedMultipliers[i]) / 1e18 / Math.sqrt(r0 * r1)
        api.add(token0s[i], r0 * fraction)
        api.add(token1s[i], r1 * fraction)
      })
      return sumUnknownTokens({ api, useDefaultCoreAssets: true, lps: validPairs })
    }
  }
})