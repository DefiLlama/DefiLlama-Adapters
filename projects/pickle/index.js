const { getConfig } = require('../helper/cache')
const { staking } = require('../helper/staking')
const { pool2 } = require('../helper/pool2')
const { sumTokens2 } = require('../helper/unwrapLPs')

const pfcore = "https://f8wgg18t1h.execute-api.us-west-1.amazonaws.com/prod/protocol/pfcore/";
const pickleAddress = "0x429881672B9AE42b8EbA0E26cD9C73711b891Ca5";

// On 2026-03-02 (MCv1, blocks 24571815-24572382, starting with tx
// 0x67932d14f93010f16d80e3440906a8f4b8c18144522c0d6e6f6360602a185191) and 2026-03-04 (MCv2,
// block 24586462, tx 0x856bfcb4d839960e1147a6b28e19509c9b19045eea3fe8bd808b9c48bbba78c1),
// Sushi governance migrated staked LP out of MasterChef v1 and v2. The strategies of these
// jars hold 0 LP since then, but balance() still returns their old MasterChef deposits.
const SUSHI_MC1_MIGRATION_TS = 1772479283
const SUSHI_MC2_MIGRATION_TS = 1772655863

const sushiMasterChefV1Jars = new Set([
  '0xCeD67a187b923F0E5ebcc77C7f2F7da20099e378', // pJar 0.99y yvBOOST/WETH (MCv1 pid 230)
  '0x5Eff6d166D66BacBC1BF52E2C54dD391AE6b1f48', // pJar 0.99i WETH/yveCRV-DAO (MCv1 pid 132)
  '0xECb520217DccC712448338B0BB9b08Ce75AD61AE', // pJar 0.99q SUSHI/WETH (MCv1 pid 12)
  '0x55282dA27a3a02ffe599f6D11314D239dAC89135', // pJar 0.99a DAI/WETH (MCv1 pid 2)
  '0xde74b6c547bd574c3527316a2eE30cd8F6041525', // pJar 0.99d WBTC/WETH (MCv1 pid 21)
  '0xa7a37aE5Cb163a3147DE83F15e15D8E5f94D6bCE', // pJar 0.99c WETH/USDT (MCv1 pid 0)
  '0x8c2D16B7F6D3F989eb4878EcF13D695A7d504E43', // pJar 0.99b USDC/WETH (MCv1 pid 1)
  '0x3261D9408604CC8607b687980D40135aFA26FfED', // pJar 0.99e YFI/WETH (MCv1 pid 11)
].map(i => i.toLowerCase()))

const sushiMasterChefV2Jars = new Set([
  '0x9eb0aAd5Bb943D3b2F7603Deb772faa35f60aDF9', // pJar 0.99x ALCX/WETH (MCv2 pid 0)
  '0x1d92e1702D7054f74eAC3a9569AeB87FC93e101D', // pjar 0.99t TRU/WETH (MCv2 pid 8)
].map(i => i.toLowerCase()))

module.exports = {
  doublecounted: true,
  misrepresentedTokens: true,
  timetravel: false,
};

const chains = ['ethereum', 'polygon', 'arbitrum', 'moonriver', 'harmony', 'okexchain', 'cronos', 'aurora', 'metis', 'moonbeam', 'optimism', 'kava']
chains.forEach(chain => {
  module.exports[chain] = {
    tvl: async (api) => {
      let { assets: { jars } } = await getConfig('pickle', pfcore)
      let key = chain
      switch (chain) {
        case 'ethereum': key = 'eth'; break;
        case 'okexchain': key = 'okex'; break;
      }
      let vaults = jars.filter(jar => jar.chain === key).map(i => i.contract)
      if (chain === 'ethereum') {
        if (api.timestamp > SUSHI_MC1_MIGRATION_TS)
          vaults = vaults.filter(i => !sushiMasterChefV1Jars.has(i.toLowerCase()))
        if (api.timestamp > SUSHI_MC2_MIGRATION_TS)
          vaults = vaults.filter(i => !sushiMasterChefV2Jars.has(i.toLowerCase()))
      }
      const tokens = await api.multiCall({ abi: 'address:token', calls: vaults, permitFailure: true })
      const bals = await api.multiCall({ abi: 'uint256:balance', calls: vaults, permitFailure: true })
      tokens.forEach((token, idx) => {
        if (token && bals[idx]) api.add(token, bals[idx])
      })
      api.removeTokenBalance('0xEd4064f376cB8d68F770FB1Ff088a3d0F3FF5c4d')
      return sumTokens2({ api, resolveLP: true, })
    }
  }
})

module.exports.ethereum.staking = staking('0xbBCf169eE191A1Ba7371F30A1C344bFC498b29Cf',pickleAddress)
module.exports.ethereum.pool2 = pool2('0xfAA267C3Bb25a82CFDB604136a29895D30fd3fd8','0xdc98556Ce24f007A5eF6dC1CE96322d65832A819')