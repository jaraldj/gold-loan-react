// Date-based simple-interest engine with reducing-balance part payments.

export function daysBetween(a, b) {
  const d1 = new Date(a + 'T00:00:00')
  const d2 = new Date(b + 'T00:00:00')
  return Math.max(0, Math.round((d2 - d1) / 86400000))
}

export function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100
}

export function todayStr() {
  const d = new Date()
  const off = d.getTimezoneOffset()
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10)
}

// Interest = principal * (rate%/100) * (days/30), counted by actual dates.
// Payments settle interest first, then reduce the principal. No penalty.
export function computeState(loan, asOf) {
  const rate = Number(loan.interestRate) / 100
  const perDay = (bal) => (bal * rate) / 30
  let bal = Number(loan.principal)
  let accrued = 0
  let last = loan.loanDate

  const pays = [...(loan.payments || [])]
    .filter((p) => p.date <= asOf)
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
    interestPaid: round2((loan.payments || []).reduce((s, p) => s + Number(p.interestPart || 0), 0)),
  }
}

// Unified state for display: closed loans use the stored closing snapshot,
// active loans are computed live to the given date.
export function loanState(loan, asOf) {
  if (loan.status !== 'active') {
    const c = loan.closing || { principal: 0, interest: 0, total: 0 }
    const days = daysBetween(loan.loanDate, loan.closedDate || asOf)
    return {
      principalOutstanding: c.principal,
      interestDue: c.interest,
      totalDue: c.total,
      days,
      months: Math.floor(days / 30),
      remDays: days % 30,
    }
  }
  return computeState(loan, asOf)
}

export const money = (n) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(n || 0))

export const num = (n) =>
  new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(Number(n || 0))

export const fmtDate = (s) => {
  if (!s) return '—'
  const d = new Date(s + 'T00:00:00')
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}
