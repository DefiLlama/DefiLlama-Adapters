const { getLogs } = require('../helper/cache/getLogs')
const { sumTokens2 } = require('../helper/unwrapLPs')

const FACTORY_V2 = '0x8F18c320771a93D76832BbB30072c011f3e3c015'
const START_BLOCK = 26480007

async function tvl(api) {
  const logs = await getLogs({
    api,
    target: FACTORY_V2,
    eventAbi: 'event EscrowCreated(address indexed escrow, address indexed buyer, address indexed seller, address token, uint256 amount, address optionalAgent)',
    onlyArgs: true,
    fromBlock: START_BLOCK,
  })
  const tokensAndOwners = logs.map((l) => [l.token, l.escrow])
  if (!tokensAndOwners.length) return {}
  return sumTokens2({ api, tokensAndOwners })
}

module.exports = {
  methodology: 'Counts ERC-20 tokens (USDT and USDC) currently locked in active non-custodial EscrowDeal V2 contracts deployed by 2Pescrow EscrowFactory on Ethereum Mainnet.',
  ethereum: { tvl },
}
