async function tvl(api) {
  const chainId = api.chainId;

  // Endpoint returns data calculated by these two packages:
  //
  // 1. https://github.com/defisaver/automation-sdk
  // 2. https://github.com/defisaver/defisaver-positions-sdk/
  //
  // By getting subscription data from the first package you can calculate balances for each position using `get${protocol_name_here}AccountBalances` method from the second package
  //
  // Match the SDK's two-hour recent window: current runs use the latest indexed snapshot, while
  // historical runs use the exact block for the requested timestamp so stale history can be backfilled.
  const isRecentRun = !api.timestamp || Date.now() / 1e3 - api.timestamp < 2 * 60 * 60;
  const block = isRecentRun ? 'latest' : await api.getBlock();
  const response = await fetch(`https://stats.defisaver.com/api/automation/tvl/per-asset?chainId=${chainId}&block=${block}`);
  const data = await response.json();

  if (response.status !== 200 || !data.balances)
    throw new Error(data.message || 'Error not handled');

  Object.entries(data.balances).forEach(([token, balance]) => {
    api.add(token, +balance)
  })
}

module.exports = {
  doublecounted: true,
  timetravel: true,
  methodology: 'TVL accounts for all assets deposited into the automated strategies.',
  ethereum: { tvl },
  arbitrum: { tvl },
  optimism: { tvl },
  base: { tvl: () => ({  }) },
};
