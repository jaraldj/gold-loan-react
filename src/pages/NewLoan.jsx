import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.jsx'
import { money, num, round2, todayStr } from '../lib/interest.js'
import { printReceipt } from '../lib/print.js'

const PURITIES = ['24', '22.5', '22', '18']

function blankItem(rates) {
  return { desc: '', purity: '22', netWt: '', ratePerGram: rates['22'] || 0 }
}

export default function NewLoan() {
  const { data, addLoan, notify } = useStore()
  const nav = useNavigate()
  const rates = data.goldRates

  const [customer, setCustomer] = useState({ name: '', phone: '', address: '', idProof: '' })
  const [items, setItems] = useState([blankItem(rates)])
  const [loanDate, setLoanDate] = useState(todayStr())
  const [principal, setPrincipal] = useState('')
  const [touchedPrincipal, setTouchedPrincipal] = useState(false)

  const rateOf = (purity) => Number(rates[purity] || 0)

  const priced = items.map((it) => ({
    ...it,
    value: round2(Number(it.netWt || 0) * Number(it.ratePerGram || 0)),
  }))
  const grossValue = round2(priced.reduce((s, it) => s + it.value, 0))
  const suggested = round2((grossValue * Number(data.settings.ltv)) / 100)

  // auto-fill suggested principal until the user types their own
  const principalVal = touchedPrincipal ? Number(principal || 0) : suggested
  const ltvUsed = grossValue > 0 ? round2((principalVal / grossValue) * 100) : 0

  const setItem = (i, patch) =>
    setItems((arr) => arr.map((it, idx) => (idx === i ? { ...it, ...patch } : it)))
  const addItem = () => setItems((a) => [...a, blankItem(rates)])
  const delItem = (i) => setItems((a) => (a.length === 1 ? a : a.filter((_, idx) => idx !== i)))

  const errors = useMemo(() => {
    const e = []
    if (!customer.name.trim()) e.push('Customer name is required')
    if (!customer.phone.trim()) e.push('Phone number is required')
    if (grossValue <= 0) e.push('Add at least one gold item with weight')
    if (principalVal <= 0) e.push('Loan amount must be greater than zero')
    if (principalVal > grossValue) e.push('Loan amount cannot exceed the gold value')
    return e
  }, [customer, grossValue, principalVal])

  const [busy, setBusy] = useState(false)

  const submit = async (print) => {
    if (errors.length) {
      notify(errors[0])
      return
    }
    setBusy(true)
    try {
      const loan = await addLoan({
        customer: { ...customer },
        items: priced,
        grossValue,
        principal: principalVal,
        interestRate: Number(data.settings.interestRate),
        ltv: ltvUsed,
        loanDate,
      })
      notify(`Loan ${loan.no} created`)
      if (print) {
        printReceipt({ shop: data.shop, loan, type: 'pledge' })
      }
      nav(`/loans/${loan.id}`)
    } catch (e) {
      notify(e.message || 'Could not create loan')
      setBusy(false)
    }
  }

  return (
    <div className="grid" style={{ gridTemplateColumns: '1fr', gap: 18 }}>
      <div className="card">
        <div className="card-h">
          <h2>Customer details</h2>
        </div>
        <div className="card-b">
          <div className="row">
            <div className="field">
              <label>Full name *</label>
              <input
                value={customer.name}
                onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
                placeholder="e.g. Ramesh Kumar"
              />
            </div>
            <div className="field">
              <label>Phone number *</label>
              <input
                value={customer.phone}
                onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                placeholder="e.g. 98765 43210"
              />
            </div>
          </div>
          <div className="row">
            <div className="field">
              <label>ID proof (Aadhaar / PAN)</label>
              <input
                value={customer.idProof}
                onChange={(e) => setCustomer({ ...customer, idProof: e.target.value })}
                placeholder="optional"
              />
            </div>
            <div className="field">
              <label>Address</label>
              <input
                value={customer.address}
                onChange={(e) => setCustomer({ ...customer, address: e.target.value })}
                placeholder="optional"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-h">
          <h2>Gold items</h2>
          <button className="btn ghost sm" onClick={addItem} type="button">
            ➕ Add item
          </button>
        </div>
        <div className="card-b">
          {priced.map((it, i) => (
            <div className="item-line" key={i}>
              <div>
                <label>Item / description</label>
                <input
                  value={it.desc}
                  onChange={(e) => setItem(i, { desc: e.target.value })}
                  placeholder="e.g. 2 bangles"
                />
              </div>
              <div>
                <label>Purity</label>
                <select
                  value={it.purity}
                  onChange={(e) => setItem(i, { purity: e.target.value, ratePerGram: rateOf(e.target.value) })}
                >
                  {PURITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}K
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label>Net weight (g)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={it.netWt}
                  onChange={(e) => setItem(i, { netWt: e.target.value })}
                  placeholder="0.00"
                />
              </div>
              <div>
                <label>Rate /g</label>
                <input
                  type="number"
                  min="0"
                  value={it.ratePerGram}
                  onChange={(e) => setItem(i, { ratePerGram: e.target.value })}
                />
              </div>
              <div style={{ textAlign: 'right' }}>
                <label>&nbsp;</label>
                <div style={{ padding: '10px 0', fontWeight: 700 }}>{money(it.value)}</div>
              </div>
              {items.length > 1 && (
                <button
                  className="btn ghost sm"
                  type="button"
                  style={{ gridColumn: '1 / -1', justifySelf: 'start', marginTop: -4 }}
                  onClick={() => delItem(i)}
                >
                  ✕ Remove this item
                </button>
              )}
            </div>
          ))}
          <div className="hint">
            Rates default to today’s Gold Rate for the selected purity — you can override per item.
          </div>
        </div>
      </div>

      <div className="grid cols-2">
        <div className="card">
          <div className="card-h">
            <h2>Loan terms</h2>
          </div>
          <div className="card-b">
            <div className="field">
              <label>Loan date</label>
              <input type="date" value={loanDate} onChange={(e) => setLoanDate(e.target.value)} />
            </div>
            <div className="field">
              <label>Loan amount (₹) *</label>
              <input
                type="number"
                min="0"
                value={touchedPrincipal ? principal : suggested}
                onChange={(e) => {
                  setTouchedPrincipal(true)
                  setPrincipal(e.target.value)
                }}
              />
              <div className="hint">
                Suggested at {num(data.settings.ltv)}% LTV = {money(suggested)}.{' '}
                {touchedPrincipal && (
                  <span
                    className="pill-link"
                    onClick={() => {
                      setTouchedPrincipal(false)
                      setPrincipal('')
                    }}
                  >
                    reset to suggested
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-h">
            <h2>Summary</h2>
          </div>
          <div className="card-b">
            <div className="kv">
              <span className="k">Total gold value</span>
              <span className="v">{money(grossValue)}</span>
            </div>
            <div className="kv">
              <span className="k">Loan-to-value</span>
              <span className="v">{num(ltvUsed)}%</span>
            </div>
            <div className="kv">
              <span className="k">Interest rate</span>
              <span className="v">{num(data.settings.interestRate)}% / month</span>
            </div>
            <div className="kv">
              <span className="k">Loan disbursed</span>
              <span className="v big">{money(principalVal)}</span>
            </div>
          </div>
        </div>
      </div>

      {errors.length > 0 && (
        <div className="hint" style={{ color: 'var(--danger)' }}>
          {errors[0]}
        </div>
      )}

      <div className="btn-row">
        <button className="btn primary" onClick={() => submit(true)} type="button" disabled={busy}>
          {busy ? 'Saving…' : '💾 Create Loan & Print Receipt'}
        </button>
        <button className="btn ghost" onClick={() => submit(false)} type="button" disabled={busy}>
          Create without printing
        </button>
      </div>
    </div>
  )
}
