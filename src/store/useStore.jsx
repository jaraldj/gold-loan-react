import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { api, getToken, setToken } from '../lib/api.js'

const Ctx = createContext(null)

export function StoreProvider({ children }) {
  const [data, setData] = useState(null) // null until first load
  const [authed, setAuthed] = useState(() => !!getToken())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 2600)
    return () => clearTimeout(t)
  }, [toast])

  const notify = useCallback((msg) => setToast(msg), [])

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const d = await api.bootstrap()
      setData(d)
    } catch (e) {
      if (e.message === 'UNAUTHORIZED') {
        setAuthed(false)
        setData(null)
      } else {
        setError(
          e.message === 'NETWORK'
            ? 'Cannot reach the server. Make sure the backend is running (npm run server).'
            : e.message
        )
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (authed) refresh()
  }, [authed, refresh])

  // ---- auth ----
  const login = async (user, pass) => {
    const r = await api.login(user, pass) // throws on bad creds / network
    setToken(r.token)
    setAuthed(true)
  }
  const logout = () => {
    setToken('')
    setAuthed(false)
    setData(null)
  }

  // ---- loans ----
  const addLoan = async (loan) => {
    const created = await api.createLoan(loan)
    await refresh()
    return created
  }
  const getLoan = (id) => (data?.loans || []).find((l) => String(l.id) === String(id))
  const addPayment = async (id, payment) => {
    await api.addPayment(id, payment)
    await refresh()
  }
  const redeemLoan = async (id, date) => {
    const r = await api.redeem(id, date) // { loan, state }
    await refresh()
    return r
  }

  // ---- settings ----
  const updateShop = async (shop) => {
    await api.updateShop(shop)
    await refresh()
  }
  const updateSettings = async (settings) => {
    await api.updateSettings(settings)
    await refresh()
  }
  const updateRates = async (rates, date) => {
    await api.updateRates(rates, date)
    await refresh()
  }
  const updateAuth = async (auth) => {
    await api.updateAuth(auth)
    await refresh()
  }

  // ---- backup / restore / reset ----
  const backup = () => api.backup()
  const restore = async (obj) => {
    await api.restore(obj)
    await refresh()
  }
  const resetAll = async () => {
    await api.reset()
    await refresh()
  }

  const value = {
    data,
    authed,
    loading,
    error,
    toast,
    notify,
    refresh,
    login,
    logout,
    addLoan,
    getLoan,
    addPayment,
    redeemLoan,
    updateShop,
    updateSettings,
    updateRates,
    updateAuth,
    backup,
    restore,
    resetAll,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}
