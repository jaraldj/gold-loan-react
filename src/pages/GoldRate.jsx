import { useState } from 'react'
import { useStore } from '../store/useStore.jsx'
import { money, fmtDate, todayStr } from '../lib/interest.js'

const PURITIES = [
  { k: '24', label: '24K (pure)' },
  { k: '22.5', label: '22.5K' },
  { k: '22', label: '22K (jewellery)' },
  { k: '18', label: '18K' },
]

export default function GoldRate() {
  const { data, updateRates, notify } = useStore()
  const [rates, setRates] = useState({ ...data.goldRates })

  const save = async () => {
    const cleaned = {}
    for (const p of PURITIES) cleaned[p.k] = Number(rates[p.k] || 0)
    try {
      await updateRates(cleaned, todayStr())
      notify('Gold rates updated for today')
    } catch (e) {
      notify(e.message || 'Could not save rates')
    }
  }

  return (
    <div className="grid cols-2">
      <div className="card">
        <div className="card-h">
          <h2>Today’s gold rate (per gram)</h2>
        </div>
        <div className="card-b">
          <div className="hint" style={{ marginBottom: 16 }}>
            Update these every morning. New loans use these rates to value the customer’s gold.
          </div>
          {PURITIES.map((p) => (
            <div className="field" key={p.k}>
              <label>{p.label} — ₹ per gram</label>
              <input
                type="number"
                min="0"
                value={rates[p.k] ?? ''}
                onChange={(e) => setRates({ ...rates, [p.k]: e.target.value })}
              />
            </div>
          ))}
          <button className="btn primary" onClick={save}>
            💾 Save today’s rates
          </button>
        </div>
      </div>

      <div className="card" style={{ alignSelf: 'start' }}>
        <div className="card-h">
          <h2>Current rates in use</h2>
        </div>
        <div className="card-b">
          {PURITIES.map((p) => (
            <div className="kv" key={p.k}>
              <span className="k">{p.label}</span>
              <span className="v">{money(data.goldRates[p.k])}/g</span>
            </div>
          ))}
          <div className="hint" style={{ marginTop: 14 }}>
            Last updated: <b>{data.rateUpdated ? fmtDate(data.rateUpdated) : 'never'}</b>
          </div>
        </div>
      </div>
    </div>
  )
}
