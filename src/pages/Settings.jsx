import { useState, useRef } from 'react'
import { useStore } from '../store/useStore.jsx'
import { todayStr } from '../lib/interest.js'

export default function Settings() {
  const { data, updateShop, updateSettings, updateAuth, backup: backupApi, restore, resetAll, notify } =
    useStore()
  const [shop, setShop] = useState({ ...data.shop })
  const [settings, setSettings] = useState({ ...data.settings })
  const [auth, setAuth] = useState({ user: data.auth.user, pass: '' })
  const fileRef = useRef(null)

  const saveShop = async () => {
    try {
      await updateShop(shop)
      notify('Shop details saved')
    } catch (e) {
      notify(e.message || 'Save failed')
    }
  }
  const saveSettings = async () => {
    try {
      await updateSettings({ interestRate: Number(settings.interestRate), ltv: Number(settings.ltv) })
      notify('Loan settings saved')
    } catch (e) {
      notify(e.message || 'Save failed')
    }
  }
  const saveAuth = async () => {
    if (!auth.user.trim()) return notify('Username is required')
    try {
      // pass left blank keeps the current password
      await updateAuth({ user: auth.user.trim(), pass: auth.pass })
      setAuth({ ...auth, pass: '' })
      notify('Login updated')
    } catch (e) {
      notify(e.message || 'Save failed')
    }
  }

  const backup = async () => {
    try {
      const dump = await backupApi()
      const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `gold-loan-backup-${todayStr()}.json`
      a.click()
      URL.revokeObjectURL(url)
      notify('Backup downloaded')
    } catch (e) {
      notify(e.message || 'Backup failed')
    }
  }
  const onRestore = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = async () => {
      try {
        await restore(JSON.parse(reader.result))
        notify('Backup restored')
      } catch {
        notify('Invalid or unreadable backup file')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }
  const wipe = async () => {
    if (window.confirm('Erase ALL loans and settings? This cannot be undone. Make a backup first.')) {
      try {
        await resetAll()
        notify('All data reset')
      } catch (e) {
        notify(e.message || 'Reset failed')
      }
    }
  }

  return (
    <div className="grid" style={{ gridTemplateColumns: '1fr' }}>
      <div className="grid cols-2">
        <div className="card">
          <div className="card-h">
            <h2>Shop details</h2>
          </div>
          <div className="card-b">
            <div className="field">
              <label>Shop name</label>
              <input value={shop.name} onChange={(e) => setShop({ ...shop, name: e.target.value })} />
            </div>
            <div className="field">
              <label>Address</label>
              <input value={shop.address} onChange={(e) => setShop({ ...shop, address: e.target.value })} />
            </div>
            <div className="row">
              <div className="field">
                <label>Phone</label>
                <input value={shop.phone} onChange={(e) => setShop({ ...shop, phone: e.target.value })} />
              </div>
              <div className="field">
                <label>License no.</label>
                <input value={shop.license} onChange={(e) => setShop({ ...shop, license: e.target.value })} />
              </div>
            </div>
            <button className="btn primary" onClick={saveShop}>
              Save shop details
            </button>
          </div>
        </div>

        <div className="card">
          <div className="card-h">
            <h2>Loan settings</h2>
          </div>
          <div className="card-b">
            <div className="field">
              <label>Interest rate (% per month) — same for every loan</label>
              <input
                type="number"
                min="0"
                step="0.1"
                value={settings.interestRate}
                onChange={(e) => setSettings({ ...settings, interestRate: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Default loan-to-value (LTV %)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={settings.ltv}
                onChange={(e) => setSettings({ ...settings, ltv: e.target.value })}
              />
              <div className="hint">Used to suggest the loan amount from the gold value.</div>
            </div>
            <button className="btn primary" onClick={saveSettings}>
              Save loan settings
            </button>
          </div>
        </div>
      </div>

      <div className="grid cols-2">
        <div className="card">
          <div className="card-h">
            <h2>Login credentials</h2>
          </div>
          <div className="card-b">
            <div className="field">
              <label>Username</label>
              <input value={auth.user} onChange={(e) => setAuth({ ...auth, user: e.target.value })} />
            </div>
            <div className="field">
              <label>New password</label>
              <input
                type="password"
                value={auth.pass}
                onChange={(e) => setAuth({ ...auth, pass: e.target.value })}
                placeholder="leave blank to keep current"
              />
              <div className="hint">Password is stored securely (hashed) on the server.</div>
            </div>
            <button className="btn primary" onClick={saveAuth}>
              Update login
            </button>
          </div>
        </div>

        <div className="card">
          <div className="card-h">
            <h2>Backup &amp; data</h2>
          </div>
          <div className="card-b">
            <div className="hint" style={{ marginBottom: 14 }}>
              All data is stored in this browser. Download a backup regularly and keep it safe.
            </div>
            <div className="btn-row">
              <button className="btn primary" onClick={backup}>
                ⬇️ Backup Data
              </button>
              <button className="btn ghost" onClick={() => fileRef.current?.click()}>
                ⬆️ Restore
              </button>
              <input ref={fileRef} type="file" accept="application/json" hidden onChange={onRestore} />
            </div>
            <hr style={{ border: 'none', borderTop: '1px solid var(--line)', margin: '18px 0' }} />
            <button className="btn danger" onClick={wipe}>
              🗑️ Erase all data
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
