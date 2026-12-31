const ADDRESSES = require('../helper/coreAssets.json')
const sdk = require("@defillama/sdk");
const { getConfig } = require("../helper/cache");
const config = {
  "ethereum": [
    {
      "metavaultRegistry": "0x16b28223b607b4d90e2ec628fdc1a0ad9ee1f6b8",
      "fromBlock": 24239595
    }
  ],
  "arbitrum": [
    {
      "metavaultRegistry": "0xa355dd06f35bcfe98e45f743397b729b93c560be",
      "fromBlock": 411893741
    }
  ],
  "base": [
    {
      "metavaultRegistry": "0xa2c9da26c1982cacaf01c5c691e0cf0aeb031ac1",
      "fromBlock": 39252883
    }
  ],
  "avax": [
    {
      "metavaultRegistry": "0xacf33983cab5f9e914e6a93a2f4d531b5c516602",
      "fromBlock": 74345784
    }
  ],
  "katana": [
    {
      "metavaultRegistry": "0x191ea03cccc27546ba9f5161b4948b6afce5263f",
      "fromBlock": 23301734
    }
  ],
  "flare": [
    {
      "metavaultRegistry": "0x2154a519d08bfd3f6e0303fd3ac0511c58424bbe",
      "fromBlock": 56197360
    }
  ]
};

// Chain name (as used in config.json) to Spectra API network slug
const CHAIN_TO_API_NETWORK = {
  ethereum: "ethereum",
  arbitrum: "arbitrum",
  base: "base",
  avax: "avalanche",
  katana: "katana",
  flare: "flare",
};

const SPECTRA_API_BASE = "https://api.spectra.finance/v1";

const abi = {
  metavaultRegistry: {
    chainsCount: "function chainsCount(address metavault) view returns (uint256)",
  },
  metavault: {
    getInfraVault: "function getInfraVault() view returns (address)",
  },
  infraVault: {
    totalAssets: "function totalAssets() view returns (uint256)",
    asset: "function asset() view returns (address)",
  },
};

const ZERO_ADDRESS = ADDRESSES.null;

const isMetavaultCountValid = (count) => {
  if (count === null || count === undefined) return false;
  try {
    return BigInt(count) >= 1n;
  } catch (e) {
    return +count >= 1;
  }
};

async function fetchMetavaultOwnerMap(chain) {
  const ownerMap = {};
  const network = CHAIN_TO_API_NETWORK[chain];
  if (!network) return ownerMap;

  try {
    const metavaults = await getConfig(
      `spectra-metavaults-api/${network}`,
      `${SPECTRA_API_BASE}/${network}/metavaults`
    );
    if (!Array.isArray(metavaults)) return ownerMap;
    for (const mv of metavaults) {
      if (mv.address) {
        ownerMap[mv.address.toLowerCase()] = mv;
      }
      if (mv.remote) {
        for (const remoteChainId of Object.keys(mv.remote)) {
          const remote = mv.remote[remoteChainId];
          if (remote?.address) {
            ownerMap[remote.address.toLowerCase()] = mv;
          }
        }
      }
    }
  } catch (e) {
    sdk.log(`spectra-metavaults: failed to fetch API for ${network}:`, e.message);
  }

  return ownerMap;
}

/**
 * Compute the Spectra-allocated amount for a metavault across all chains,
 * denominated in raw underlying token units (matching totalAssets units).
 *
 * "Spectra" = PT + YT + LP positions + wrapper IBT balances.
 */
function computeSpectraAllocation(metavault) {
  if (!metavault?.positions?.length) return 0;

  const underlyingDecimals = metavault.underlying?.decimals ?? metavault.decimals ?? 18;
  let totalSpectraUnderlying = 0;

  for (const pos of metavault.positions) {

    const ptDecimals = pos.decimals ?? 18;
    const pool = pos.pools?.[0];

    // --- PT balance ---
    const ptBalanceRaw = BigInt(pos.balance || 0);
    if (ptBalanceRaw > 0n) {
      let ptPriceUnderlying;
      if (pool?.ptPrice?.underlying != null) {
        ptPriceUnderlying = pool.ptPrice.underlying;
      } else if (pos.maturityValue?.underlying != null) {
        ptPriceUnderlying = pos.maturityValue.underlying;
      }
      if (ptPriceUnderlying != null) {
        totalSpectraUnderlying +=
          Number(ptBalanceRaw) / 10 ** ptDecimals * ptPriceUnderlying;
      }
    }

    // --- YT balance ---
    const ytBalanceRaw = BigInt(pos.yt?.balance || 0);
    if (ytBalanceRaw > 0n && pool?.ytPrice?.underlying != null) {
      totalSpectraUnderlying +=
        Number(ytBalanceRaw) / 10 ** ptDecimals * pool.ytPrice.underlying;
    }

    // --- LP balances (across all pools) ---
    if (pos.pools) {
      for (const p of pos.pools) {
        const lpBalanceRaw = BigInt(p.lpt?.balance || 0);
        if (lpBalanceRaw > 0n && p.lpt?.price?.underlying != null) {
          const lpDecimals = p.lpt.decimals ?? 18;
          totalSpectraUnderlying +=
            Number(lpBalanceRaw) / 10 ** lpDecimals * p.lpt.price.underlying;
        }
      }
    }

    // --- Wrapper IBT balance (IBT that wraps another token via Spectra) ---
    if (pos.ibt?.baseIbt?.balance) {
      const ibtBalanceRaw = BigInt(pos.ibt.baseIbt.balance);
      if (ibtBalanceRaw > 0n && pos.ibt?.price?.underlying != null) {
        const ibtDecimals = pos.ibt.decimals ?? 18;
        totalSpectraUnderlying +=
          Number(ibtBalanceRaw) / 10 ** ibtDecimals * pos.ibt.price.underlying;
      }
    }
  }

  // Convert from underlying floating-point back to raw token units
  return Math.floor(totalSpectraUnderlying * 10 ** underlyingDecimals);
}

const getMetavaultTVL = async (api, metavaultSources) => {
  if (!metavaultSources.length) return;

  // Fetch API metavault data (provides metavault addresses/wrappers and Spectra allocation deduction).
  // Previously this scanned all chain blocks with noTarget eth_getLogs only to filter by apiOwnerMap below.
  const apiOwnerMap = await fetchMetavaultOwnerMap(api.chain);
  const wrappersMap = {};
  for (const mv of Object.values(apiOwnerMap)) {
    const owner = mv.address;
    const wrapper = mv.vault;
    const infraVaultFromApi = mv.infraVault;
    if (!owner || (!wrapper && !infraVaultFromApi)) continue;
    const key = (wrapper || infraVaultFromApi).toLowerCase();
    wrappersMap[key] = { owner, wrapper, infraVaultFromApi };
  }

  const wrappers = Object.values(wrappersMap);
  if (!wrappers.length) return;

  const registryCounts = await Promise.all(
    metavaultSources.map(({ metavaultRegistry }) =>
      api.multiCall({
        target: metavaultRegistry,
        calls: wrappers.map(({ owner }) => ({ params: [owner] })),
        abi: abi.metavaultRegistry.chainsCount,
        permitFailure: true,
      })
    )
  );

  const validWrappers = wrappers.filter((_, i) =>
    registryCounts.some((counts) => isMetavaultCountValid(counts[i]))
  );
  if (!validWrappers.length) return;

  const wrapperInfraVaults = await api.multiCall({
    calls: validWrappers.map(({ wrapper }) => ({ target: wrapper })),
    abi: abi.metavault.getInfraVault,
    permitFailure: true,
  });

  // Track infraVault to owner address for API lookup
  const uniqueInfraVaults = {};
  const infraVaultToOwner = {};
  validWrappers.forEach(({ owner, infraVaultFromApi }, i) => {
    let infraVault = wrapperInfraVaults[i];
    if (!infraVault || infraVault.toLowerCase() === ZERO_ADDRESS)
      infraVault = infraVaultFromApi;
    if (!infraVault || infraVault.toLowerCase() === ZERO_ADDRESS) return;
    const infraKey = infraVault.toLowerCase();
    uniqueInfraVaults[infraKey] = infraVault;
    // owner matches API mv.address
    infraVaultToOwner[infraKey] = (typeof owner === 'string' ? owner : '').toLowerCase();
  });

  const infraVaults = Object.values(uniqueInfraVaults);
  if (!infraVaults.length) return;

  const [assets, totalAssets] = await Promise.all([
    api.multiCall({
      calls: infraVaults,
      abi: abi.infraVault.asset,
      permitFailure: true,
    }),
    api.multiCall({
      calls: infraVaults,
      abi: abi.infraVault.totalAssets,
      permitFailure: true,
    }),
  ]);

  assets.forEach((asset, i) => {
    const balance = totalAssets[i];
    if (!asset || asset.toLowerCase() === ZERO_ADDRESS || !balance) return;

    // Deduct the portion already deposited into Spectra (PT/YT/LP/wrapper IBT)
    // Skip entirely if we can't find this metavault in the API response
    const infraKey = infraVaults[i].toLowerCase();
    const ownerAddr = infraVaultToOwner[infraKey];
    const apiMetavault = ownerAddr ? apiOwnerMap[ownerAddr] : undefined;
    if (!apiMetavault) return;

    const spectraAmount = BigInt(computeSpectraAllocation(apiMetavault));
    const adjustedBalance = BigInt(balance) - spectraAmount;

    if (adjustedBalance > 0n) {
      api.add(asset, adjustedBalance.toString());
    }
  });
};

const tvl = async (api) => {
  const sources = config[api.chain];
  const metavaultSources = sources.filter(
    ({ metavaultRegistry }) => metavaultRegistry
  );
  await getMetavaultTVL(api, metavaultSources);
};

module.exports = {
  methodology: `TVL is the total value of assets deposited in Spectra MetaVaults, excluding the portion allocated to Spectra V2 (PT, YT, LP, wrapper IBT).`,
  hallmarks: [["2026-02-12", "MetaVaults Launch"]],
};

Object.keys(config).forEach((chain) => {
  module.exports[chain] = { tvl };
});