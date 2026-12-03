const { getConnection } = require('../helper/solana');
const ADDRESSES = require('../helper/coreAssets.json');
const { PublicKey } = require('@solana/web3.js');

// Solana: MarketStats PDA (seeds ["market_stats"]) of the legacy OnRe program onreuGhHHgVzMWSkj2oQDLDtvvGvoepBPkqyaubFcwe.
// Swap this address for the modular program's market stats account once it is live.
const SOLANA_MARKET_STATS = new PublicKey('BuPMet2URHuTVKSHpj32AjsXxHgdsqeA1i82dr1b4Mi5');
// Account layout: 8 discriminator | u64 apy | u64 circulating_supply | u64 nav | i64 nav_adjustment | u64 tvl | ...
const TVL_OFFSET = 40;

// Ethereum: OnRe diamond and the ONyc managed token
const ETHEREUM_DIAMOND = '0xf199FC4f70a020745c41aa452A0dc43DB9a2ca2D';
const ETHEREUM_ONYC = '0xaD6cbfC79DA040713BFFB939f16927c15BAdc837';
const MARKET_STATS_ABI = 'function marketStats(address managedToken) view returns ((uint256 apy, uint256 circulatingSupply, uint256 nav, int256 navAdjustment, uint256 tvl, uint64 lastUpdatedAt, uint64 lastUpdatedBlock) stats)';

const ONYC_DECIMALS = 9n; // same on Solana and Ethereum
const USDC_DECIMALS = 6n;

async function solanaTvl(api) {
  const account = await getConnection().getAccountInfo(SOLANA_MARKET_STATS);
  if (!account) throw new Error('OnRe market stats account not found');

  // circulating ONyc supply * NAV, in USD with ONyc decimals
  const tvl = account.data.readBigUInt64LE(TVL_OFFSET);
  api.add(ADDRESSES.solana.USDC, tvl / 10n ** (ONYC_DECIMALS - USDC_DECIMALS));
}

async function ethereumTvl(api) {
  // tvl = circulating ONyc supply (totalSupply minus excluded addresses) * NAV, in USD with ONyc decimals
  const { tvl } = await api.call({ target: ETHEREUM_DIAMOND, params: ETHEREUM_ONYC, abi: MARKET_STATS_ABI });
  api.add(ADDRESSES.ethereum.USDC, BigInt(tvl) / 10n ** (ONYC_DECIMALS - USDC_DECIMALS));
}

module.exports = {
  timetravel: false,
  misrepresentedTokens: true,
  methodology: 'TVL is the circulating supply of ONyc (total supply minus balances of excluded protocol addresses) multiplied by its on-chain NAV, reported in USD.',
  solana: { tvl: solanaTvl },
  ethereum: { tvl: ethereumTvl },
};
