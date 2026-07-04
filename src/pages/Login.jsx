import { useState } from 'react'
import { useStore } from '../store/useStore.jsx'

export default function Login() {
  const { login } = useStore()
  const [user, setUser] = useState('')
  const [pass, setPass] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    setBusy(true)
    try {
      await login(user.trim(), pass)
    } catch (e2) {
      setErr(
        e2.message === 'NETWORK'
          ? 'Cannot reach the server. Start the backend (npm run server) and try again.'
          : 'Wrong username or password. Please try again.'
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="logo">🪙</div>
        <h1>Gold Loan Management</h1>
        <div className="sub">Staff Login</div>
        <form onSubmit={submit}>
          {err && <div className="err">{err}</div>}
          <div className="field">
            <label>Username</label>
            <input value={user} onChange={(e) => setUser(e.target.value)} autoFocus placeholder="admin" />
          </div>
          <div className="field">
            <label>Password</label>
            <input
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              placeholder="••••••••"
            />
          </div>
          <button className="btn primary" style={{ width: '100%' }} type="submit" disabled={busy}>
            {busy ? 'Logging in…' : 'Log in'}
          </button>
        </form>
        <div className="demo">Default login: admin / admin123 — change it in Settings.</div>
      </div>
    </div>
  )
}
