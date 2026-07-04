import { Routes, Route, Navigate } from 'react-router-dom'
import { useStore } from './store/useStore.jsx'
import Layout from './components/Layout.jsx'
import Login from './pages/Login.jsx'
import Dashboard from './pages/Dashboard.jsx'
import NewLoan from './pages/NewLoan.jsx'
import Loans from './pages/Loans.jsx'
import LoanDetail from './pages/LoanDetail.jsx'
import GoldRate from './pages/GoldRate.jsx'
import Reports from './pages/Reports.jsx'
import Settings from './pages/Settings.jsx'

function Splash() {
  const { loading, error, refresh, logout } = useStore()
  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="logo">🪙</div>
        {error ? (
          <>
            <h1 style={{ fontSize: 20 }}>Can’t load data</h1>
            <div className="sub" style={{ color: 'var(--danger)' }}>{error}</div>
            <div className="btn-row" style={{ justifyContent: 'center', marginTop: 8 }}>
              <button className="btn primary" onClick={refresh}>
                Retry
              </button>
              <button className="btn ghost" onClick={logout}>
                Log out
              </button>
            </div>
          </>
        ) : (
          <div className="sub" style={{ marginTop: 12 }}>
            {loading ? 'Loading…' : 'Connecting…'}
          </div>
        )}
      </div>
    </div>
  )
}

export default function App() {
  const { authed, data, toast } = useStore()

  let body
  if (!authed) {
    body = (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  } else if (!data) {
    body = <Splash />
  } else {
    body = (
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/loans/new" element={<NewLoan />} />
          <Route path="/loans" element={<Loans />} />
          <Route path="/loans/:id" element={<LoanDetail />} />
          <Route path="/gold-rate" element={<GoldRate />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    )
  }

  return (
    <>
      {body}
      {toast && <div className="toast">{toast}</div>}
    </>
  )
}
