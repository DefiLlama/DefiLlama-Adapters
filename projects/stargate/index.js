const ADDRESSES = require('../helper/coreAssets.json')
const axios = require('axios');

// Active staking contract since the 2025-12-03 migration, plus the previous contract it replaced.
const STAKING_CONTRACTS = [
  '0x03C557bE98123fdb6faD325328AC6eB77de7248C',
  '0x1856c533ac2d94340aaa8544d35a5c1d4a21dee7',
];
const VET_ADDRESS = ADDRESSES.null;
const NODE_URL = 'https://mainnet.vechain.org';

async function getBlockAtTimestamp(timestamp) {
  const { data: best } = await axios.get(`${NODE_URL}/blocks/best`);
  if (timestamp >= best.timestamp) return best.number;
  let low = 0;
  let high = best.number;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    const { data: block } = await axios.get(`${NODE_URL}/blocks/${mid}`);
    if (block.timestamp < timestamp) low = mid + 1;
    else high = mid;
  }
  return low;
}

async function getTotalVetStaked(revision) {
  const query = revision ? `?revision=${revision}` : '';
  const responses = await Promise.all(
    STAKING_CONTRACTS.map((contract) => axios.get(`${NODE_URL}/accounts/${contract}${query}`))
  );
  return responses.reduce((total, { data }) => total + BigInt(data.balance), 0n);
}

async function tvl(api) {
  const isHistorical = api.timestamp && api.timestamp < Date.now() / 1000 - 3600;
  const block = isHistorical ? await getBlockAtTimestamp(api.timestamp) : undefined;
  const totalVetStaked = await getTotalVetStaked(block);

  api.add(VET_ADDRESS, totalVetStaked)
}

module.exports = {
  timetravel: true,
  misrepresentedTokens: false,
  methodology: 'Reads the total VET staked in the active and previous Stargate staking contracts on VeChain',
  vechain: { tvl },
};
