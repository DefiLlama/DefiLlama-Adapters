const ADDRESSES = require('../helper/coreAssets.json')

const ESCROW = '0x1c3ad48dedf52fd1ea547535ebaada89eebec81d'
const LENS = '0xd3b8b21e3d1b843309eadf905c6cc178a5edc712'
const RETAIN_TOKEN = '0x95b1a956c528cad84ae1781896f9a798c38e2dc8'
const PAGE_SIZE = 200

const ABI = {
  offerCount: 'uint256:offerCount',
  refiLineCount: 'uint256:refiLineCount',
  loanCount: 'uint256:loanCount',
  getOffers:
    'function getOffers(uint256 fromId, uint256 limit) view returns (tuple(uint256 id, tuple(address lender, uint8 termDays, uint16 rateBps, address collateral, uint256 hypePerToken, uint256 minBorrowHype, uint256 available) offer)[])',
  getRefiLines:
    'function getRefiLines(uint256 fromId, uint256 limit) view returns (tuple(uint256 id, tuple(address lender, bool active, uint64 reserveExpiry, address collateral, uint16 refiInterestBps, uint32 refiDuration, uint16 commitmentFeeBps, uint256 refiPrincipalPerToken, uint256 free, uint256 reserved, uint256 bondRetain) line)[])',
  getLoans:
    'function getLoans(uint256 fromId, uint256 limit) view returns (tuple(uint256 id, tuple(address borrower, uint8 status, uint64 maturity, address lender, address collateral, address cell, uint256 count, uint256 repayAmount) loan, tuple(uint256 lineId, uint256 hype, uint256 retainDeposit, uint256 preFundedTopUp, bool autoExecute, address submitter, uint256 maxTopUpHype) reservation, uint8 rc, bool matured)[])',
}

async function fetchPages(api, countAbi, pageAbi) {
  const total = Number(await api.call({ target: ESCROW, abi: countAbi }))
  const rows = []
  for (let fromId = 1; fromId <= total; fromId += PAGE_SIZE) {
    const page = await api.call({ target: LENS, abi: pageAbi, params: [fromId, PAGE_SIZE] })
    rows.push(...page)
  }
  return rows
}

async function tvl(api) {
  const [offers, lines, loans] = await Promise.all([
    fetchPages(api, ABI.offerCount, ABI.getOffers),
    fetchPages(api, ABI.refiLineCount, ABI.getRefiLines),
    fetchPages(api, ABI.loanCount, ABI.getLoans),
  ])

  let idleHype = 0n
  for (const { offer } of offers) {
    idleHype += BigInt(offer.available)
  }
  for (const { line } of lines) {
    idleHype += BigInt(line.free) + BigInt(line.reserved)
  }

  const seenCells = new Set()
  const tokensAndOwners = []
  for (const { loan, reservation } of loans) {
    if (Number(loan.status) !== 1) continue // 1 == Status.ACTIVE
    idleHype += BigInt(reservation.preFundedTopUp)
    const cell = loan.cell.toLowerCase()
    if (seenCells.has(cell)) continue
    seenCells.add(cell)
    if (loan.collateral.toLowerCase() === RETAIN_TOKEN) continue
    tokensAndOwners.push([loan.collateral, loan.cell])
  }

  if (idleHype > 0n) {
    api.add(ADDRESSES.null, idleHype.toString())
  }
  if (tokensAndOwners.length > 0) {
    await api.sumTokens({ tokensAndOwners })
  }
}

async function borrowed(api) {
  const loans = await fetchPages(api, ABI.loanCount, ABI.getLoans)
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
