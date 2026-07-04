import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useStore } from '../store/useStore.jsx'
import { computeState, loanState, money, num, fmtDate, todayStr } from '../lib/interest.js'
import { printReceipt } from '../lib/print.js'

export default function LoanDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { data, getLoan, addPayment, redeemLoan, notify } = useStore()
  const loan = getLoan(id)
  const today = todayStr()

  const [asOf, setAsOf] = useState(today)
  const [payAmt, setPayAmt] = useState('')

  if (!loan) {
    return (
      <div className="empty">
        <p>Loan not found.</p>
        <Link className="btn ghost" to="/loans">
          Back to loans
        </Link>
      </div>
    )
  }

  const active = loan.status === 'active'
  const st = active ? computeState(loan, asOf) : loanState(loan, loan.closedDate || asOf)

  const doRedeem = async () => {
    if (!window.confirm(`Close loan ${loan.no} and return the gold?\nTotal collected: ${money(st.totalDue)}`)) return
    try {
      const r = await redeemLoan(loan.id, asOf)
      const closed = { ...loan, status: 'closed', closedDate: asOf, closing: r.state }
      printReceipt({ shop: data.shop, loan: closed, state: { ...r.state, asOf }, type: 'close' })
      notify(`Loan ${loan.no} closed`)
    } catch (e) {
      notify(e.message || 'Could not close loan')
    }
  }

  const doPartPay = async () => {
    const amt = Number(payAmt)
    if (!amt || amt <= 0) return notify('Enter a payment amount')
    if (amt > st.totalDue) return notify('Payment cannot exceed the total due')
    try {
      await addPayment(loan.id, { date: asOf, amount: amt, type: 'part' })
      setPayAmt('')
      notify('Part payment recorded')
    } catch (e) {
      notify(e.message || 'Could not record payment')
    }
  }

  const reprintPledge = () => printReceipt({ shop: data.shop, loan, type: 'pledge' })

  return (
    <div>
      <span className="back-link" onClick={() => nav('/loans')}>
        ← Back to loans
      </span>

      <div className="grid cols-2">
        {/* left: customer + gold */}
        <div className="card">
          <div className="card-h">
            <h2>
              {loan.no} &nbsp;
              <span className={`badge ${active ? 'active' : 'closed'}`}>{active ? 'Active' : 'Closed'}</span>
            </h2>
          </div>
          <div className="card-b">
            <div className="kv">
              <span className="k">Customer</span>
              <span className="v">{loan.customer.name}</span>
            </div>
            <div className="kv">
              <span className="k">Phone</span>
              <span className="v">{loan.customer.phone}</span>
            </div>
            {loan.customer.idProof && (
              <div className="kv">
                <span className="k">ID proof</span>
                <span className="v">{loan.customer.idProof}</span>
              </div>
            )}
            <div className="kv">
              <span className="k">Pledged on</span>
              <span className="v">{fmtDate(loan.loanDate)}</span>
            </div>
            {!active && (
              <div className="kv">
                <span className="k">Closed on</span>
                <span className="v">{fmtDate(loan.closedDate)}</span>
              </div>
            )}

            <div className="section-title">Gold pledged</div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Purity</th>
                    <th className="num">Net wt</th>
                    <th className="num">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {loan.items.map((it, i) => (
                    <tr key={i}>
                      <td>{it.desc || '—'}</td>
                      <td>{it.purity}K</td>
                      <td className="num">{num(it.netWt)} g</td>
                      <td className="num">{money(it.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button className="btn ghost sm" style={{ marginTop: 12 }} onClick={reprintPledge}>
              🖨️ Re-print pledge receipt
            </button>
          </div>
        </div>

        {/* right: money / actions */}
        <div className="card">
          <div className="card-h">
            <h2>{active ? 'Settlement' : 'Closed'}</h2>
          </div>
          <div className="card-b">
            {active && (
              <div className="field">
                <label>Calculate as of date</label>
                <input type="date" value={asOf} min={loan.loanDate} onChange={(e) => setAsOf(e.target.value)} />
                <div className="hint">
                  {st.days} days ({st.months} month{st.months === 1 ? '' : 's'} {st.remDays} day
                  {st.remDays === 1 ? '' : 's'}) at {num(loan.interestRate)}% / month
                </div>
              </div>
            )}

            <div className="kv">
              <span className="k">Principal outstanding</span>
              <span className="v">{money(st.principalOutstanding)}</span>
            </div>
            <div className="kv">
              <span className="k">Interest due</span>
              <span className="v">{money(st.interestDue)}</span>
            </div>
            <div className="kv">
              <span className="k">{active ? 'Total to collect' : 'Total collected'}</span>
              <span className="v big">{money(st.totalDue)}</span>
            </div>

            {active ? (
              <>
                <div className="btn-row" style={{ marginTop: 18 }}>
                  <button className="btn primary" onClick={doRedeem}>
                    ✅ Redeem &amp; Return Gold
                  </button>
                </div>

                <div className="section-title">Record a part payment</div>
                <div className="row" style={{ alignItems: 'flex-end' }}>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label>Amount (₹)</label>
                    <input
                      type="number"
                      min="0"
                      value={payAmt}
                      onChange={(e) => setPayAmt(e.target.value)}
                      placeholder="e.g. 5000"
                    />
                  </div>
                  <button className="btn gold" style={{ flex: '0 0 auto' }} onClick={doPartPay}>
                    Add payment
                  </button>
                </div>
                <div className="hint">
                  Interest is settled first, then the principal is reduced. No penalty applies.
                </div>
              </>
            ) : (
              <div className="hint" style={{ marginTop: 12 }}>
                This loan is fully settled and the gold has been returned.
              </div>
            )}
          </div>
        </div>
      </div>

      {(loan.payments || []).length > 0 && (
        <>
          <div className="section-title">Payment history</div>
          <div className="card">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th className="num">Amount</th>
                    <th className="num">→ Interest</th>
                    <th className="num">→ Principal</th>
                  </tr>
                </thead>
                <tbody>
                  {loan.payments.map((p, i) => (
                    <tr key={i}>
                      <td>{fmtDate(p.date)}</td>
                      <td>{p.type === 'redeem' ? 'Full redemption' : 'Part payment'}</td>
                      <td className="num">{money(p.amount)}</td>
                      <td className="num">{money(p.interestPart)}</td>
                      <td className="num">{money(p.principalPart)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
