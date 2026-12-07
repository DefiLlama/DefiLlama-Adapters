const ADDRESSES = require('./coreAssets.json')
const { sumTokensExport, nullAddress } = require('./sumTokens')
const { chainsWithTokenPullSupport } = require('./token')
const { defaultTokens } = require('./cex')
const { getUniqueAddresses } = require('./utils')
const sdk = require('@defillama/sdk')
const { sumTokensDebank } = require('./debank')

const ARB = ADDRESSES.arbitrum.ARB;

function treasuryExports(config) {
  const { isComplex, complexOwners = [], ...chains } = config;

  const exportObj = {};

  Object.keys(chains).forEach(chain => {
    let { ownTokenOwners = [], ownTokens = [], owners = [], tokens = [], blacklistedTokens = [] } = config[chain]
    const tvlConfig = { permitFailure: true, ...config[chain] };

    if (chain === 'solana') {
      tvlConfig.solOwners = owners;
    } else if (config[chain].fetchCoValentTokens !== false) {
      if (chainsWithTokenPullSupport.has(chain)) {
        tvlConfig.fetchCoValentTokens = true;
        if (!tvlConfig.tokenConfig) tvlConfig.tokenConfig = { onlyWhitelisted: false };
      } else if (defaultTokens[chain]) {
        tvlConfig.tokens = [tokens, defaultTokens[chain]].flat();
      }
    }

    tvlConfig.blacklistedTokens = [...ownTokens, ...blacklistedTokens];

    if (chain === 'arbitrum') tvlConfig.tokens = [...tokens, ARB];
    if (!Array.isArray(tvlConfig.tokens)) tvlConfig.tokens = [];

    const baseExport = { tvl: sumTokensExport(tvlConfig) };

    const complexExport = isComplex ? {
      [chain]: {
        tvl: async (api) => {
          if (!complexOwners.length) return api.getBalances();
          const bl = getUniqueAddresses([...ownTokens, ...blacklistedTokens], false)
          await sumTokensDebank(api, complexOwners, { blacklistedTokens: bl, stripPoolTokens: true })
          return api.getBalances();
        }
      }
    } : null;

    if (isComplex) {
      exportObj[chain] = {
        tvl: sdk.util.sumChainTvls([baseExport.tvl, complexExport[chain].tvl])
      };
    } else {
      exportObj[chain] = baseExport;
    }

    if (ownTokens.length > 0) {
      // token auto-discovery must not run here: this bucket is meant to hold ownTokens
      // only, and anything it finds is already counted in the tvl bucket above (staked SOL included)
      const { solOwners, fetchCoValentTokens, tokenConfig, includeStakedSol, solidlyVeNfts = [], ...other } = config[chain];
      // veNft locks are added as their base token whatever `tokens` says, so keep only those locking an own token
      const ownTokenSet = new Set(ownTokens.map(i => i.toLowerCase()))
      const opts = {
        ...other,
        owners: [...owners, ...ownTokenOwners],
        tokens: ownTokens,
        chain,
        uniV3WhitelistedTokens: ownTokens,
        solidlyVeNfts: solidlyVeNfts.filter(i => ownTokenSet.has(i.baseToken.toLowerCase())),
      };
      exportObj[chain].ownTokens = sumTokensExport(opts);
    }
  });

  return exportObj;
}

function ohmStaking(exports) {
  const dummyTvl = () => ({})
  const newExports = {}
  Object.entries(exports).forEach(([chain, value]) => {
    if (typeof value === 'object' && typeof value.tvl === 'function') {
      newExports[chain] = { ...value, tvl: dummyTvl }
    } else {
      newExports[chain] = value
    }
  })
  return newExports
}

function ohmTreasury(exports) {
  const dummyTvl = () => ({})
  const newExports = {}
  Object.entries(exports).forEach(([chain, value]) => {
    if (typeof value === 'object' && typeof value.staking === 'function') {
      newExports[chain] = { ...value, }
      delete newExports[chain].staking
    } else {
      newExports[chain] = value
    }
  })
  return newExports
}

module.exports = {
  nullAddress,
  treasuryExports,
  ohmTreasury,
  ohmStaking,
}
