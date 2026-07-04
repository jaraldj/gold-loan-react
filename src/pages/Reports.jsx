import { useStore } from '../store/useStore.jsx'
import { computeState, loanState, money, todayStr, fmtDate } from '../lib/interest.js'

export default function Reports() {
  const { data, notify } = useStore()
  const today = todayStr()

  const active = data.loans.filter((l) => l.status === 'active')
  const closed = data.loans.filter((l) => l.status !== 'active')

  const totalLent = data.loans.reduce((s, l) => s + Number(l.principal), 0)
  const principalOut = active.reduce((s, l) => s + computeState(l, today).principalOutstanding, 0)
  const interestOut = active.reduce((s, l) => s + computeState(l, today).interestDue, 0)
  const interestEarned = data.loans.reduce(
    (s, l) => s + (l.payments || []).reduce((a, p) => a + Number(p.interestPart || 0), 0),
    0
  )
  const goldWeight = active.reduce(
    (s, l) => s + (l.items || []).reduce((a, it) => a + Number(it.netWt || 0), 0),
    0
  )

  const exportCsv = () => {
    const head = [
      'Loan No',
      'Customer',
      'Phone',
      'Loan Date',
      'Status',
      'Principal',
      'Interest Rate %/mo',
      'Principal Outstanding',
      'Interest Due',
      'Total Due',
      'Closed Date',
    ]
    const lines = data.loans.map((l) => {
      const st = loanState(l, today)
      return [
        l.no,
        l.customer.name,
        l.customer.phone,
        l.loanDate,
        l.status,
        l.principal,
        l.interestRate,
        st.principalOutstanding,
        st.interestDue,
        st.totalDue,
        l.closedDate || '',
      ]
    })
    const csv = [head, ...lines]
      .map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `gold-loans-${today}.csv`
    a.click()
    URL.revokeObjectURL(url)
    notify('CSV exported')
  }

  return (
    <div>
      <div className="grid cols-3" style={{ marginBottom: 8 }}>
        <div className="stat">
          <div className="lbl">Total Ever Lent</div>
          <div className="val">{money(totalLent)}</div>
          <div className="foot">{data.loans.length} loans</div>
        </div>
        <div className="stat">
          <div className="lbl">Principal Outstanding</div>
          <div className="val">{money(principalOut)}</div>
          <div className="foot">{active.length} active</div>
        </div>
        <div className="stat">
          <div className="lbl">Interest Accrued (open)</div>
          <div className="val gold">{money(interestOut)}</div>
          <div className="foot">not yet collected</div>
        </div>
        <div className="stat">
          <div className="lbl">Interest Earned</div>
          <div className="val gold">{money(interestEarned)}</div>
          <div className="foot">collected to date</div>
        </div>
        <div className="stat">
          <div className="lbl">Gold Held</div>
          <div className="val">{goldWeight.toFixed(2)} g</div>
          <div className="foot">in active pledges</div>
        </div>
        <div className="stat">
          <div className="lbl">Loans Closed</div>
          <div className="val">{closed.length}</div>
          <div className="foot">gold returned</div>
        </div>
      </div>

      <div className="btn-row" style={{ margin: '18px 0' }}>
        <button className="btn primary" onClick={exportCsv}>
          ⬇️ Export all loans (CSV)
        </button>
      </div>

      <div className="section-title">All loans</div>
      <div className="card">
        {data.loans.length === 0 ? (
          <div className="empty">No loans to report yet.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Loan #</th>
                  <th>Customer</th>
                  <th>Date</th>
                  <th className="num">Principal</th>
                  <th className="num">Total Due / Paid</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.loans.map((l) => {
                  const st = loanState(l, today)
                  return (
                    <tr key={l.id}>
                      <td>{l.no}</td>
                      <td>{l.customer.name}</td>
                      <td>{fmtDate(l.loanDate)}</td>
                      <td className="num">{money(l.principal)}</td>
                      <td className="num">{money(st.totalDue)}</td>
                      <td>
                        <span className={`badge ${l.status === 'active' ? 'active' : 'closed'}`}>
                          {l.status === 'active' ? 'Active' : 'Closed'}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
