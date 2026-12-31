const { treasuryExports } = require('../helper/treasury');

const equity = '0x1bA26788dfDe592fec8bcB0Eaff472a42BE341B2'; // Equity contract address from ChainAddressMap.ethereum.equity
const frankencoin = '0xB58E61C3098d85632Df34EecfB899A1Ed80921cB'; // Frankencoin token address from ChainAddressMap.ethereum.frankencoin

const base = treasuryExports({
  ethereum: {
    owners: [equity],
    ownTokens: [frankencoin],
  },
});

async function ownTokens(api) {
  const protocolEquity = await api.call({
    abi: 'uint256:equity',
    target: frankencoin,
  });
  api.add(frankencoin, protocolEquity);
  return api.getBalances();
}

module.exports = {
  ...base,
  ethereum: {
    ...base.ethereum,
    ownTokens,
  },
  methodology: 'Treasury is the Frankencoin protocol equity (excluding minter reserves) returned by ZCHF.equity(), plus any other tokens held in the Equity contract.',
};