const ADDRESSES = require('../helper/coreAssets.json')

// Onrail: first-lien residential transition loans (RTLs) bought by an onchain vault on Base.
// Each loan is a loan NFT; the vault issues ONRC to KYC'd investors.
const VAULT = '0x01112A114ee295bDa46Bba944955865f2B2629C2'   // Onrail Core LP (ONRC)
const LOAN_NFT = '0x01112A1116809DD1831D2118edd78702c7dd05a0' // Onrail Loan NFT (LOAN-NFT)
const USDC = ADDRESSES.base.USDC

const abi = {
  balanceOf: 'function balanceOf(address owner) view returns (uint256)',
  tokenOfOwnerByIndex: 'function tokenOfOwnerByIndex(address owner, uint256 index) view returns (uint256)',
  getState: 'function getState(uint256 rtlId) view returns ((uint8 status, uint64 unpaidPrincipal, uint64 unfundedHoldback, uint64 fundedHoldback, uint64 interestReserve))',
}

async function tvl(api) {
  await api.getBlock() // read the USDC balances and the loan principal at one block

  // USDC in the vault, plus funded-but-undrawn holdback, which the loan NFT contract
  // holds in USDC until the borrower draws it
  await api.sumTokens({ owners: [VAULT, LOAN_NFT], tokens: [USDC] })

  // unpaid principal of every loan NFT the vault holds, read from the loan NFT contract
  const count = await api.call({ abi: abi.balanceOf, target: LOAN_NFT, params: [VAULT] })
  const calls = Array.from({ length: Number(count) }, (_, i) => ({ target: LOAN_NFT, params: [VAULT, i] }))
  const ids = await api.multiCall({ abi: abi.tokenOfOwnerByIndex, calls })
  const states = await api.multiCall({ abi: abi.getState, target: LOAN_NFT, calls: ids })
  states.forEach(state => api.add(USDC, state.unpaidPrincipal))
}

module.exports = {
  misrepresentedTokens: true, // loan principal is added as USDC; the loans themselves are first-lien mortgages
  methodology: 'TVL is the USDC held on Base by the Onrail vault and by the loan NFT contract (funded holdback not yet drawn), plus the unpaid principal of the first-lien residential transition loans the vault holds. Each loan is a token in the Onrail loan NFT contract, and its unpaid principal is read from that token on chain.',
  start: '2026-11-24',
  base: { tvl },
}
