// Server-side copy of the interest engine (source of truth for payment allocation).

export function daysBetween(a, b) {
  const d1 = new Date(a + 'T00:00:00')
  const d2 = new Date(b + 'T00:00:00')
  return Math.max(0, Math.round((d2 - d1) / 86400000))
}

export function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100
}

// interest = principal * (rate%/100) * (days/30), by actual dates.
// Payments settle interest first, then reduce principal. No penalty.
export function computeState(loan, asOf) {
  const rate = Number(loan.interestRate) / 100
  const perDay = (bal) => (bal * rate) / 30
  let bal = Number(loan.principal)
  let accrued = 0
  let last = loan.loanDate

  const pays = [...(loan.payments || [])]
    .filter((p) => p.type !== 'redeem' && p.date <= asOf)
    .sort((a, b) => (a.date < b.date ? -1 : 1))

  for (const p of pays) {
    const d = daysBetween(last, p.date)
    accrued += perDay(bal) * d
    last = p.date
    let amt = Number(p.amount)
    const payInt = Math.min(amt, accrued)
    accrued -= payInt
    amt -= payInt
    bal = Math.max(0, bal - amt)
  }

  const d = daysBetween(last, asOf)
  accrued += perDay(bal) * d

  const totalDays = daysBetween(loan.loanDate, asOf)
  return {
    principalOutstanding: round2(bal),
    interestDue: round2(accrued),
    totalDue: round2(bal + accrued),
    days: totalDays,
    months: Math.floor(totalDays / 30),
    remDays: totalDays % 30,
  }
}
