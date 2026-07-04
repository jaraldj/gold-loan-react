// Talks to the Node/Express backend. In dev, Vite proxies /api -> :4000.
// In production the same Node server serves this build, so /api is same-origin.

const BASE = import.meta.env.VITE_API_URL || '/api'

let token = localStorage.getItem('glf_token') || ''
export function setToken(t) {
  token = t || ''
  if (t) localStorage.setItem('glf_token', t)
  else localStorage.removeItem('glf_token')
}
export function getToken() {
  return token
}

async function req(method, path, body) {
  let res
  try {
    res = await fetch(BASE + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error('NETWORK')
  }
  if (res.status === 401) {
    setToken('')
    throw new Error('UNAUTHORIZED')
  }
  if (!res.ok) {
    let msg = 'HTTP ' + res.status
    try {
      const j = await res.json()
      if (j.error) msg = j.error
    } catch {
      /* ignore */
    }
    throw new Error(msg)
  }
  const ct = res.headers.get('content-type') || ''
  return ct.includes('application/json') ? res.json() : res.text()
}

export const api = {
  login: (user, pass) => req('POST', '/login', { user, pass }),
  bootstrap: () => req('GET', '/bootstrap'),
  createLoan: (loan) => req('POST', '/loans', loan),
  addPayment: (id, payment) => req('POST', `/loans/${id}/payments`, payment),
  redeem: (id, date) => req('POST', `/loans/${id}/redeem`, { date }),
  updateShop: (shop) => req('PUT', '/shop', shop),
  updateSettings: (settings) => req('PUT', '/settings', settings),
  updateRates: (rates, date) => req('PUT', '/gold-rates', { rates, date }),
  updateAuth: (auth) => req('PUT', '/auth', auth),
  backup: () => req('GET', '/backup'),
  restore: (data) => req('POST', '/restore', data),
  reset: () => req('POST', '/reset'),
}
