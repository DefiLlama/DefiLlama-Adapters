// DefiLlama TVL Adapter for CIDE Network (Wrapped CIDE wCIDE Uniswap V3 Liquidity)
// Target PR path: projects/cide-network/index.js
const { sumTokens2 } = require('../helper/unwrapLPs');

const WCIDE = '0xBAaC12868348DCCAA67E4cEC2D42fea5A6bD1133';
const POOLS_ETH = [
  '0x65A388943C249411Ee756a3Df048E5542538d00c', // wCIDE / USDT 0.3%
  '0x557C25B184075495a0c6E3c3447f4DFF8704A302', // wCIDE / WETH 0.3%
];

async function tvl(api) {
  return sumTokens2({
    api,
    owners: POOLS_ETH,
    tokens: [
      WCIDE,
      '0xdAC17F958D2ee523a2206206994597C13D831ec7', // USDT
      '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', // WETH
    ],
  });
}

module.exports = {
  methodology: 'Counts locked liquidity in official Ethereum Uniswap V3 wCIDE pools backed 1:1 by CIDE Layer-1 reserve.',
  ethereum: { tvl },
};
