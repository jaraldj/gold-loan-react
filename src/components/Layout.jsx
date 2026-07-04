import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useStore } from '../store/useStore.jsx'
import { money } from '../lib/interest.js'

const NAV = [
  { to: '/', icon: '🏠', label: 'Dashboard', end: true },
  { to: '/loans/new', icon: '➕', label: 'New Loan' },
  { to: '/loans', icon: '📋', label: 'Loans' },
  { to: '/gold-rate', icon: '🪙', label: 'Gold Rate' },
  { to: '/reports', icon: '📊', label: 'Reports' },
  { to: '/settings', icon: '⚙️', label: 'Settings' },
]

const TITLES = {
  '/': 'Dashboard',
  '/loans/new': 'New Gold Loan',
  '/loans': 'Loans',
  '/gold-rate': 'Daily Gold Rate',
  '/reports': 'Reports',
  '/settings': 'Settings',
}

export default function Layout() {
  const { data, logout } = useStore()
  const loc = useLocation()
  const title = TITLES[loc.pathname] || (loc.pathname.startsWith('/loans/') ? 'Loan Details' : 'Gold Loan')
  const rate22 = data.goldRates['22']

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="logo">🪙 {shortName(data.shop.name)}</div>
          <div className="sub">Gold Loan Management</div>
        </div>
        <nav className="nav">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}>
              <span className="ic">{n.icon}</span>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">
          Logged in as <b>{data.auth.user}</b>
          <button onClick={logout}>Log out</button>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <h1>{title}</h1>
          <span className="rate-chip">
            22K rate today: <b>{money(rate22)}</b>/g
          </span>
        </header>
        <div className="content">
          <Outlet />
        </div>
      </div>
    </div>
  )
}

function shortName(name) {
  const w = String(name || 'Gold Finance').split(' ')
  return w.length > 2 ? w.slice(0, 2).join(' ') : name
}
