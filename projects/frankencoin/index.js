const { getLogs } = require('../helper/cache/getLogs')

// @dev: mapping of XCHF, VCHF, CHFAU to its Bridges
const XCHFBridge = ["0xb4272071ecadd69d933adcd19ca99fe80664fc08", "0x7bbe8F18040aF0032f4C2435E7a76db6F1E346DF"];
const VCHFBridge = ["0x79d4f0232A66c4c91b89c76362016A1707CFBF4f", "0x3b71ba73299f925a837836160c3e1fec74340403"];
const CHFAUBridge = ["0xBD4DfC058eb95b8De5ceAF39966A1a70F5556F78", "0x3e445ff4ddDf0ff8aE7458c9746eD80bD664F6C1"];

const MINTING_HUB_V1 = '0x7546762fdb1a6d9146b33960545C3f6394265219';
const MINTING_HUB_V2 = '0xDe12B620A8a714476A97EfD14E6F7180Ca653557';

async function tvl(api) {
  // @dev: register bridged token as collateral for backing and TVL
  const tokensAndOwners = [XCHFBridge, VCHFBridge, CHFAUBridge];

  const v1Logs = await getLogs({
    api,
    target: MINTING_HUB_V1,
    eventAbi: 'event PositionOpened(address indexed owner, address indexed position, address zchf, address collateral, uint256 price)',
    onlyArgs: true,
    fromBlock: 18452205,
  })
  const v2Logs = await getLogs({
    api,
    target: MINTING_HUB_V2,
    eventAbi: 'event PositionOpened(address indexed owner, address indexed position, address original, address collateral)',
    onlyArgs: true,
    fromBlock: 21381449,
  })

  const positions = v1Logs.concat(v2Logs);
  const isClosed = await api.multiCall({ abi: 'bool:isClosed', calls: positions.map(i => i.position) });

  positions.forEach((p, idx) => {
    if (!isClosed[idx]) tokensAndOwners.push([p.collateral, p.position]);
  });

  return api.sumTokens({ tokensAndOwners });
}

module.exports = {
  ethereum: {
    tvl,
  },
  start: '2023-10-28',
}