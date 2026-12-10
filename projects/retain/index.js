const ADDRESSES = require('../helper/coreAssets.json')

const ESCROW = '0x1c3ad48dedf52fd1ea547535ebaada89eebec81d'
const LENS = '0xd3b8b21e3d1b843309eadf905c6cc178a5edc712'
const RETAIN_TOKEN = '0x95b1a956c528cad84ae1781896f9a798c38e2dc8'
const PAGE_SIZE = 200

const ABI = {
  loanCount: 'uint256:loanCount',
  getLoans:
    'function getLoans(uint256 fromId, uint256 limit) view returns (tuple(uint256 id, tuple(address borrower, uint8 status, uint64 maturity, address lender, address collateral, address cell, uint256 count, uint256 repayAmount) loan, tuple(uint256 lineId, uint256 hype, uint256 retainDeposit, uint256 preFundedTopUp, bool autoExecute, address submitter, uint256 maxTopUpHype) reservation, uint8 rc, bool matured)[])',
}

async function fetchLoans(api) {
  const total = Number(await api.call({ target: ESCROW, abi: ABI.loanCount }))
  const rows = []
  for (let fromId = 1; fromId <= total; fromId += PAGE_SIZE) {
    const page = await api.call({ target: LENS, abi: ABI.getLoans, params: [fromId, PAGE_SIZE] })
    rows.push(...page)
  }
  return rows
}

async function tvl(api) {
  const loans = await fetchLoans(api)

  const seenCells = new Set()
  const tokensAndOwners = [[ADDRESSES.null, ESCROW]]
  for (const { loan } of loans) {
    if (Number(loan.status) !== 1) continue // 1 == Status.ACTIVE
    const cell = loan.cell.toLowerCase()
    if (seenCells.has(cell)) continue
    seenCells.add(cell)
    if (loan.collateral.toLowerCase() === RETAIN_TOKEN) continue
    tokensAndOwners.push([loan.collateral, loan.cell])
  }

  await api.sumTokens({ tokensAndOwners })
}

async function borrowed(api) {
  const loans = await fetchLoans(api)
  let totalDebt = 0n
  for (const { loan } of loans) {
    if (Number(loan.status) !== 1) continue // 1 == Status.ACTIVE
    totalDebt += BigInt(loan.repayAmount)
  }
  if (totalDebt > 0n) {
    api.add(ADDRESSES.null, totalDebt.toString())
  }
}

module.exports = {
  methodology:
    'TVL counts ERC-20 collateral sealed inside each active loan EIP-1167 cell (deduplicated per cell across rollovers) plus unlent HYPE held in RetainEscrow offers, reserve lines, and pre-funded roll top-ups. Borrowed counts active fixed HYPE repayment obligations. Returnable $RETAIN reserve-line bonds and rollover deposits are excluded from TVL.',
  start: '2026-12-07',
  elysium: {
    tvl,
    borrowed,
  },
}
