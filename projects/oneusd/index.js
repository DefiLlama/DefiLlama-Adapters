const ONEUSD = '0xff42c13d927a6b9265236619161accb227b6d452'

async function tvl(api) {
  const supply = await api.call({ abi: 'erc20:totalSupply', target: ONEUSD })
  api.add(ONEUSD, supply)
}

module.exports = {
  methodology: 'TVL is the total supply of ONEUSD minted on ONEchain, read on-chain via totalSupply(). ONEUSD is backed by delta-neutral basis-trading positions (spot crypto and liquid USD collateral hedged with perpetual futures on centralized exchanges), short-term US Treasury bills, cash & equivalents, and a reserve fund; the issuer mints 1 ONEUSD for each USDT added to the backing, and the backing NAV is tracked daily against circulating supply. The backing is not added separately.',
  cross: { tvl },
}
