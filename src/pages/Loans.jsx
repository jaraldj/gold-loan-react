import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/useStore.jsx'
import { loanState, money, todayStr, fmtDate } from '../lib/interest.js'

export default function Loans() {
  const { data } = useStore()
  const today = todayStr()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    return data.loans.filter((l) => {
      if (filter === 'active' && l.status !== 'active') return false
      if (filter === 'closed' && l.status === 'active') return false
      if (!term) return true
      return (
        l.customer.name.toLowerCase().includes(term) ||
        (l.customer.phone || '').toLowerCase().includes(term) ||
        l.no.toLowerCase().includes(term)
      )
    })
  }, [data.loans, q, filter])

  return (
    <div>
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-b" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            style={{ flex: 2, minWidth: 240 }}
            placeholder="🔍 Search by customer name, phone, or loan number…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoFocus
          />
          <select style={{ flex: 1, minWidth: 140 }} value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All loans</option>
            <option value="active">Active only</option>
            <option value="closed">Closed only</option>
          </select>
          <Link className="btn primary" to="/loans/new">
            ➕ New Loan
          </Link>
        </div>
      </div>

      <div className="card">
        {rows.length === 0 ? (
          <div className="empty">
            <div className="big">🔍</div>
            <p>No loans match your search.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Loan #</th>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Date</th>
                  <th className="num">Principal</th>
                  <th className="num">Total Due</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => {
                  const st = loanState(l, today)
                  return (
                    <tr key={l.id}>
                      <td>
                        <Link className="pill-link" to={`/loans/${l.id}`}>
                          {l.no}
                        </Link>
                      </td>
                      <td>{l.customer.name}</td>
                      <td>{l.customer.phone}</td>
                      <td>{fmtDate(l.loanDate)}</td>
                      <td className="num">{money(l.principal)}</td>
                      <td className="num">{l.status === 'active' ? money(st.totalDue) : '—'}</td>
                      <td>
                        <span className={`badge ${l.status === 'active' ? 'active' : 'closed'}`}>
                          {l.status === 'active' ? 'Active' : 'Closed'}
                        </span>
                      </td>
                      <td>
                        <Link className="btn ghost sm" to={`/loans/${l.id}`}>
                          Open
                        </Link>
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
