const VAULTS = {
  '0xaf3d76f1834a1d425780943c99ea8a608f8a93f9': '0x21928bC4026545bB7359db19d3C8e872da72279F', // AAPL
  '0x12f190a9f9d7d37a250758b26824b97ce941bf54': '0x5Cd9573c3C5252AB4CDf8Bd7234B1aA84c44fa35', // AMZN
  '0xdf0992e440dd0be65bd8439b609d6d4366bf1cb5': '0xaEdc9B89D41f32b0691585fd3F1bE1E5D6Bc608D', // CRCL
  '0x2e0847e8910a9732eb3fb1bb4b70a580adad4fe3': '0x0CC0e28f15E250307D141e261F42a709C0F213ea', // GOOGL
  '0xc0d6457c16cc70d6790dd43521c899c87ce02f35': '0x207d010A05AD4CbB951aC8c691E5612A8FB3621d', // META
  '0xe93237c50d904957cf27e7b1133b510c669c2e74': '0x1fdc03cca8aEA23B9Bc7c272B07F1338Ea611616', // MSFT
  '0xff080c8ce2e5feadaca0da81314ae59d232d4afd': '0xd180F0256BEc885c38A8d14Ef88CB51d3E9B598C', // MU
  '0xd0601ce157db5bdc3162bbac2a2c8af5320d9eec': '0xfeaD90B132B3C733c04F85E6dD4D299bB2D8C413', // NVDA
  '0x894e1ec2d74ffe5aef8dc8a9e84686accb964f2a': '0x7B900d63b61BaFB9D71760D7B903Fb522c591A15', // PLTR
  '0x411efb0e7f985935daec3d4c3ebaea0d0ad7d89f': '0x7c18DaeB57Fe3C6dE699AcBb3fc120e46fAA9049', // SLV
  '0x4a0e65a3eccec6dbe60ae065f2e7bb85fae35eea': '0x37a0E50FAF7EcEF39c7c9e69AEaD982F49149Bb5', // SPCX
  '0x117cc2133c37b721f49de2a7a74833232b3b4c0c': '0x0c96158BA514042ad4B9Ca8B24E77DE094478CFB', // SPY
  '0x322f0929c4625ed5bad873c95208d54e1c003b2d': '0xBcDc85766BfD254dDFC4b5F5C6e6dFA6d2251fbC', // TSLA
  '0x5fc5360d0400a0fd4f2af552add042d716f1d168': '0x9462F8b1Bf6d3a9e399CeC2d8b35B052F9e7327E', // USDG
  '0x0bd7d308f8e1639fab988df18a8011f41eacad73': '0xE4B7f320195b9FBd404D5406d155CB97b1b4c6de', // WETH
  '0x40858070814a57fdf33a613ae84fe0a8b4a874f7': '0x116198B6c8a2E9d27AD998619277Cd68b219A909', // syrupUSDG
}

const PSM_RESERVES = [
  {
    token: '0x5fc5360d0400a0fd4f2af552add042d716f1d168', // USDG
    holder: '0x87a30D236FBcdBfA1bf8E954D389811AEAA0Fa80',
  },
]

async function tvl(api) {
  const calls = [
    ...Object.entries(VAULTS).map(([token, holder]) => ({
      target: token,
      params: [holder],
    })),
    ...PSM_RESERVES.map(({ token, holder }) => ({
      target: token,
      params: [holder],
    })),
  ]

  const balances = await api.multiCall({
    abi: 'erc20:balanceOf',
    calls,
  })

  calls.forEach((call, i) => {
    const balance = balances[i]
    if (balance == null) return
    api.add(call.target, BigInt(balance))
  })
}

module.exports = {
  methodology:
    'TVL counts collateral tokens held directly by Arrow Finance vault managers and USDG reserves held by its main Peg Stability Module. The frxUSD reserve is excluded until a supported price source is available. Borrowed aUSD, Stability Pool aUSD deposits, governance tokens, and separate strategy balances are excluded.',
  robinhood: { tvl },
}
