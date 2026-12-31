const ADDRESSES = require( '../helper/coreAssets.json' )

const TD_CONTRACT = '0x469bbd88eEA8A2D9a5C6c82d9890Cf60962C27e6';

// On 2026-12-25 the owner key upgraded and drained every funded strategy (Base, Ethereum, Sei, Plume).
// netAsset only changes on mint/burn/updateYield, so it never registered the loss and still reads ~225k.
const DRAINED_AT = 1798222173; // 2026-12-25 18:09:33 UTC, first drain tx

async function tvl(api) {
  if (!api.timestamp || api.timestamp >= DRAINED_AT) return {};

  const [netAsset, tdDecimals, usdcDecimals] = await Promise.all([
    api.call({
      target: TD_CONTRACT,
      abi: 'uint256:netAsset',
    }),
    api.call({
      target: TD_CONTRACT,
      abi: 'erc20:decimals',
    }),
    api.call({
      target: ADDRESSES.base.USDC,
      abi: 'erc20:decimals',
    }),
  ])
    
  const diff = BigInt(tdDecimals) - BigInt(usdcDecimals)
  let normalized
  if (diff >= 0n) {
    normalized = BigInt(netAsset) / (10n ** diff)
  } else {
    normalized = BigInt(netAsset) * (10n ** (-diff))
  }

  api.add(ADDRESSES.base.USDC, normalized.toString())
}

module.exports = {
  methodology: 'TVL is derived from netAsset (total assets under management), normalized to USDC. Counted as 0 since 2026-12-25, when all strategies were drained.',
  start: '2026-03-20',
  hallmarks: [
    ['2026-12-25', 'Owner key drains all strategies'],
  ],
  base: {
    tvl,
  }
}; 