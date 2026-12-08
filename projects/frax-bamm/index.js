const { sumUnknownTokens } = require('../helper/unknownTokens')

const badPair = '0x70a2882533b929dcaabbbabbaf36e2ac8c22c899'

module.exports = {
  methodology: "Sums the TVL of all Bamms Deployed via the factory",
};

const config = {
  fraxtal: {
    factory: "0x19928170D739139bfbBb6614007F8EEeD17DB0Ba"
  }
};


Object.keys(config).forEach(chain => {
  const { factory, } = config[chain]
  module.exports[chain] = {
    tvl: async (api) => {
      const bamms = await api.fetchList({ lengthAbi: 'bammsLength', itemAbi: 'bamms', target: factory })
      const token0s = await api.multiCall({ abi: 'address:token0', calls: bamms })
      const token1s = await api.multiCall({ abi: 'address:token1', calls: bamms })
      const pairs = await api.multiCall({ abi: 'address:pair', calls: bamms })
      const badIndex = pairs.findIndex(pair => pair.toLowerCase() === badPair)
      if (badIndex !== -1) {
        const pair = pairs[badIndex]
        const reserves = await api.call({ target: pair, abi: 'function getReserves() view returns (uint112, uint112, uint32)' })
        const supply = await api.call({ target: token0s[badIndex], abi: 'erc20:totalSupply' })
        if (BigInt(reserves[0]) > BigInt(supply)) {
          // This pool has a corrupted dUSD reserve. Use its actual balances for BAMM's LP share.
          const owner = bamms[badIndex]
          const sqrtRented = await api.call({ target: owner, abi: 'uint256:sqrtRented' })
          if (BigInt(sqrtRented) !== 0n) throw new Error(`Cannot value rented assets with corrupted reserves: ${pair}`)
          const [lpBalance, lpSupply, balance0, balance1, direct0, direct1] = await Promise.all([
            api.call({ target: pair, abi: 'erc20:balanceOf', params: owner }),
            api.call({ target: pair, abi: 'erc20:totalSupply' }),
            api.call({ target: token0s[badIndex], abi: 'erc20:balanceOf', params: pair }),
            api.call({ target: token1s[badIndex], abi: 'erc20:balanceOf', params: pair }),
            api.call({ target: token0s[badIndex], abi: 'erc20:balanceOf', params: owner }),
            api.call({ target: token1s[badIndex], abi: 'erc20:balanceOf', params: owner }),
          ])
          if (BigInt(lpSupply) === 0n) throw new Error(`Zero LP supply for ${pair}`)
          const ownerTokens = bamms.flatMap((v, i) => i === badIndex ? [] : [[[token0s[i], token1s[i], pairs[i]], v]])
          await sumUnknownTokens({ api, ownerTokens, useDefaultCoreAssets: true, lps: pairs.filter((_, i) => i !== badIndex) })
          api.add(token0s[badIndex], (BigInt(direct0) + BigInt(balance0) * BigInt(lpBalance) / BigInt(lpSupply)).toString())
          api.add(token1s[badIndex], (BigInt(direct1) + BigInt(balance1) * BigInt(lpBalance) / BigInt(lpSupply)).toString())
          return api.getBalances()
        }
      }
      const ownerTokens = bamms.map((v, i) => [[token0s[i], token1s[i], pairs[i]], v])
      return sumUnknownTokens({ api, ownerTokens, useDefaultCoreAssets: true, lps: pairs })
    },
    borrowed: async (api) => {
      const bamms = await api.fetchList({ lengthAbi: 'bammsLength', itemAbi: 'bamms', target: factory })
      const pairs = await api.multiCall({ abi: 'address:pair', calls: bamms })
      const token0s = await api.multiCall({ abi: 'address:token0', calls: pairs })
      const token1s = await api.multiCall({ abi: 'address:token1', calls: pairs })
      const reserves = await api.multiCall({ abi: 'function getReserves() view returns (uint112, uint112, uint32)', calls: pairs })
      const sqrtRenteds = await api.multiCall({ abi: 'uint256:sqrtRented', calls: bamms })
      const rentedMultipliers = await api.multiCall({ abi: 'uint256:rentedMultiplier', calls: bamms })

      pairs.forEach((_, i) => {
        const sqrtR = Number(sqrtRenteds[i])
        if (!sqrtR) return
        const r0 = Number(reserves[i][0])
        const r1 = Number(reserves[i][1])
        if (!r0 || !r1) return
        const fraction = sqrtR * Number(rentedMultipliers[i]) / 1e18 / Math.sqrt(r0 * r1)
        api.add(token0s[i], r0 * fraction)
        api.add(token1s[i], r1 * fraction)
      })
      return sumUnknownTokens({ api, useDefaultCoreAssets: true, lps: pairs })
    }
  }
})
