const { getConfig } = require("../helper/cache");
const { sumTokens2, } = require("../helper/unwrapLPs");
const { sumTokens } = require("../helper/chain/bitcoin");
const bitcoinAddressBook = require('../helper/bitcoin-book/index.js');
const { sumTokens2: solanaSumTokens2 } = require("../helper/solana.js");

const solvbtcListUrl = 'https://raw.githubusercontent.com/solv-finance/solv-protocol-defillama/refs/heads/main/solvbtc.json';

async function bitcoinTvl(api) {
  return sumTokens({ owners: await bitcoinAddressBook.solvBTC(), timestamp: api.timestamp })
}

async function tvl(api) {
  let solvbtc = (await getConfig('solv-protocol/solvbtc', solvbtcListUrl));

  await otherDeposit(api, solvbtc);
  await solanaTvl(api, solvbtc)
}

async function otherDeposit(api, solvbtc) {
  if (!solvbtc[api.chain] || !solvbtc[api.chain]["otherDeposit"]) {
    return;
  }
  let otherDeposit = solvbtc[api.chain]["otherDeposit"];

  let tokensAndOwners = []
  for (const deposit of otherDeposit["depositAddress"]) {
    for (const tokenAddress of otherDeposit["tokens"]) {
      tokensAndOwners.push([tokenAddress, deposit])
    }
  }

  await sumTokens2({ api, tokensAndOwners, permitFailure: true });
}

async function solanaTvl(api, solvbtc) {
  if (!solvbtc[api.chain] || !solvbtc[api.chain]["depositTokens"] || api.chain !== 'solana') {
    return;
  }
  let depositTokens = solvbtc[api.chain]["depositTokens"];
  const tokensAndOwners = depositTokens.tokensAndOwners;

  return await solanaSumTokens2({ api, tokensAndOwners });
}

// node test.js projects/solvbtc
['bitcoin', 'ethereum', 'bsc', 'polygon', 'arbitrum', 'mantle', 'merlin', 'avax', 'bob', 'base', 'solana', 'xlayer'].forEach(chain => {
  if (chain == 'bitcoin') {
    module.exports[chain] = {
      tvl: bitcoinTvl,
    }
  } else {
    module.exports[chain] = {
      tvl
    }
  }
})
