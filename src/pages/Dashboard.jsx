import { Link } from 'react-router-dom'
import { useStore } from '../store/useStore.jsx'
import { computeState, loanState, money, todayStr, fmtDate } from '../lib/interest.js'

export default function Dashboard() {
  const { data } = useStore()
  const today = todayStr()
  const active = data.loans.filter((l) => l.status === 'active')
  const closed = data.loans.filter((l) => l.status !== 'active')

  const outstanding = active.reduce((s, l) => s + computeState(l, today).totalDue, 0)
  const principalOut = active.reduce((s, l) => s + computeState(l, today).principalOutstanding, 0)
  const interestAccrued = active.reduce((s, l) => s + computeState(l, today).interestDue, 0)

  const recent = [...data.loans].slice(0, 6)

  return (
    <div>
      <div className="grid cols-4" style={{ marginBottom: 8 }}>
        <div className="stat">
          <div className="lbl">Active Loans</div>
          <div className="val">{active.length}</div>
          <div className="foot">{closed.length} closed</div>
        </div>
        <div className="stat">
          <div className="lbl">Principal Out</div>
          <div className="val">{money(principalOut)}</div>
          <div className="foot">money lent, unpaid</div>
        </div>
        <div className="stat">
          <div className="lbl">Interest Accrued</div>
          <div className="val gold">{money(interestAccrued)}</div>
          <div className="foot">as of today</div>
        </div>
        <div className="stat">
          <div className="lbl">Total Receivable</div>
          <div className="val">{money(outstanding)}</div>
          <div className="foot">principal + interest</div>
        </div>
      </div>

      <div className="btn-row" style={{ margin: '20px 0 6px' }}>
        <Link className="btn primary" to="/loans/new">
          ➕ New Loan
        </Link>
        <Link className="btn ghost" to="/loans">
          🔍 Find a Loan to Redeem
        </Link>
        <Link className="btn gold" to="/gold-rate">
          🪙 Update Gold Rate
        </Link>
      </div>

      <div className="section-title">Recent loans</div>
      <div className="card">
        {recent.length === 0 ? (
          <div className="empty">
            <div className="big">🪙</div>
            <p>No loans yet. Click “New Loan” to create the first pledge.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Loan #</th>
                  <th>Customer</th>
                  <th>Date</th>
                  <th className="num">Principal</th>
                  <th className="num">Total Due</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((l) => {
                  const st = loanState(l, today)
                  return (
                    <tr key={l.id}>
                      <td>
                        <Link className="pill-link" to={`/loans/${l.id}`}>
                          {l.no}
                        </Link>
                      </td>
                      <td>{l.customer.name}</td>
                      <td>{fmtDate(l.loanDate)}</td>
                      <td className="num">{money(l.principal)}</td>
                      <td className="num">{l.status === 'active' ? money(st.totalDue) : '—'}</td>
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
