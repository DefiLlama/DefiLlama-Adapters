const VUSD_GATEWAY = "0xDaD503f8B9d42bb7af3AfC588358D30163e4416F";
const VETBTC_GATEWAY = "0xCBA2Ffa0AC52d7871a4221a871793Eb788013faB";

const gateways = [VUSD_GATEWAY, VETBTC_GATEWAY];

async function tvl(api) {
  // Resolve the current Treasury for each Gateway (Treasury proxies can be swapped/migrated)
  const treasuries = await api.multiCall({
    abi: "address:treasury",
    calls: gateways,
  });

  for (const treasury of treasuries) {
    // 1. Dynamically discover whitelisted collateral tokens from Treasury config
    const tokens = await api.call({
      target: treasury,
      abi: "function whitelistedTokens() view returns (address[])",
    });

    // 2. Fetch withdrawable balances (Treasury idle + Vault strategies) strictly
    const withdrawableBalances = await api.multiCall({
      target: treasury,
      abi: "function withdrawable(address) view returns (uint256)",
      calls: tokens,
    });

    tokens.forEach((token, i) => {
      api.add(token, withdrawableBalances[i]);
    });
  }
}

module.exports = {
  methodology: "TVL reads the current Treasury from each Vetro Gateway (gateway.treasury()), dynamically discovers whitelisted collateral tokens from those Treasuries and queries their total withdrawable balances (combining treasury idle funds and vault yield strategy allocations).",
  doublecounted: true,
  ethereum: { tvl },
};
