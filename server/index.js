import express from 'express'
import cors from 'cors'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { initStore, getStore } from './db.js'
import { computeState, round2 } from './interest.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PORT = process.env.PORT || 4000

// JWT secret: prefer an env var (set in the cloud so logins survive redeploys),
// otherwise persist a generated one locally.
const secretFile = path.join(__dirname, 'secret.txt')
let JWT_SECRET = process.env.JWT_SECRET
if (!JWT_SECRET) {
  if (fs.existsSync(secretFile)) {
    JWT_SECRET = fs.readFileSync(secretFile, 'utf8').trim()
  } else {
    JWT_SECRET = crypto.randomBytes(32).toString('hex')
    try {
      fs.writeFileSync(secretFile, JWT_SECRET)
    } catch {
      /* read-only fs — in-memory secret still works this run */
    }
  }
}

await initStore()
const store = getStore()

const app = express()
const corsOrigin = process.env.CORS_ORIGIN
app.use(cors(corsOrigin ? { origin: corsOrigin.split(',').map((s) => s.trim()) } : {}))
app.use(express.json({ limit: '5mb' }))

// wrap async handlers so a rejection becomes a clean 500 instead of a crash
const h = (fn) => (req, res) =>
  fn(req, res).catch((e) => {
    console.error(e)
    res.status(500).json({ error: 'server error' })
  })

function auth(req, res, next) {
  const hdr = req.headers.authorization || ''
  const token = hdr.startsWith('Bearer ') ? hdr.slice(7) : ''
  try {
    jwt.verify(token, JWT_SECRET)
    next()
  } catch {
    res.status(401).json({ error: 'unauthorized' })
  }
}

// ---- public ----
app.post(
  '/api/login',
  h(async (req, res) => {
    const { user, pass } = req.body || {}
    const s = await store.getSettings()
    if (user === s.auth.user && bcrypt.compareSync(String(pass || ''), s.authHash)) {
      const token = jwt.sign({ user }, JWT_SECRET, { expiresIn: '12h' })
      return res.json({ token, user })
    }
    res.status(401).json({ error: 'Wrong username or password' })
  })
)

app.get('/api/health', (_req, res) => res.json({ ok: true }))

// ---- protected ----
app.use('/api', auth)

app.get(
  '/api/bootstrap',
  h(async (_req, res) => {
    const s = await store.getSettings()
    const { authHash, seq, ...pub } = s // never expose the hash/seq
    res.json({ ...pub, loans: await store.getLoans() })
  })
)

app.post(
  '/api/loans',
  h(async (req, res) => {
    res.json(await store.createLoan(req.body || {}))
  })
)

app.post(
  '/api/loans/:id/payments',
  h(async (req, res) => {
    const loan = await store.getLoan(Number(req.params.id))
    if (!loan) return res.status(404).json({ error: 'not found' })
    if (loan.status !== 'active') return res.status(400).json({ error: 'loan already closed' })

    const { date, amount } = req.body || {}
    const amt = Number(amount)
    if (!date || !amt || amt <= 0) return res.status(400).json({ error: 'invalid payment' })

    const st = computeState(loan, date)
    if (amt > st.totalDue + 0.5) return res.status(400).json({ error: 'amount exceeds total due' })

    const interestPart = round2(Math.min(amt, st.interestDue))
    const rec = { date, amount: round2(amt), type: 'part', interestPart, principalPart: round2(amt - interestPart) }
    const payments = [...loan.payments, rec]
    const after = computeState({ ...loan, payments }, date)

    let status = loan.status
    let closing = null
    let closedDate = loan.closedDate
    if (after.totalDue <= 0.5) {
      status = 'closed'
      closedDate = date
      closing = { principal: st.principalOutstanding, interest: st.interestDue, total: st.totalDue }
    }
    res.json(await store.updateLoan(loan.id, { payments, status, closing, closedDate }))
  })
)

app.post(
  '/api/loans/:id/redeem',
  h(async (req, res) => {
    const loan = await store.getLoan(Number(req.params.id))
    if (!loan) return res.status(404).json({ error: 'not found' })
    if (loan.status !== 'active') return res.status(400).json({ error: 'loan already closed' })
    const date = req.body?.date
    if (!date) return res.status(400).json({ error: 'date required' })

    const st = computeState(loan, date)
    const rec = {
      date,
      amount: st.totalDue,
      type: 'redeem',
      interestPart: st.interestDue,
      principalPart: st.principalOutstanding,
    }
    const closing = { principal: st.principalOutstanding, interest: st.interestDue, total: st.totalDue }
    const updated = await store.updateLoan(loan.id, {
      payments: [...loan.payments, rec],
      status: 'closed',
      closing,
      closedDate: date,
    })
    res.json({ loan: updated, state: st })
  })
)

app.put(
  '/api/shop',
  h(async (req, res) => {
    await store.updateShop(req.body || {})
    res.json({ ok: true })
  })
)
app.put(
  '/api/settings',
  h(async (req, res) => {
    await store.updateSettings(req.body || {})
    res.json({ ok: true })
  })
)
app.put(
  '/api/gold-rates',
  h(async (req, res) => {
    await store.updateRates(req.body?.rates || {}, req.body?.date || '')
    res.json({ ok: true })
  })
)
app.put(
  '/api/auth',
  h(async (req, res) => {
    const b = req.body || {}
    if (!b.user) return res.status(400).json({ error: 'username required' })
    await store.updateAuth(b.user, b.pass ? bcrypt.hashSync(String(b.pass), 10) : null)
    res.json({ ok: true })
  })
)

app.get(
  '/api/backup',
  h(async (_req, res) => res.json(await store.backup()))
)
app.post(
  '/api/restore',
  h(async (req, res) => {
    const data = req.body || {}
    if (!data.settings || !Array.isArray(data.loans))
      return res.status(400).json({ error: 'invalid backup' })
    await store.restore(data)
    res.json({ ok: true })
  })
)
app.post(
  '/api/reset',
  h(async (_req, res) => {
    await store.reset()
    res.json({ ok: true })
  })
)

// ---- serve the built frontend if present, else friendly root ----
const distDir = path.join(__dirname, '..', 'dist')
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir))
  app.get('*', (_req, res) => res.sendFile(path.join(distDir, 'index.html')))
} else {
  app.get('/', (_req, res) =>
    res.json({ ok: true, service: 'Gold Loan API', health: '/api/health', api: '/api/*' })
  )
}

app.listen(PORT, () => console.log(`Gold Loan API running on http://localhost:${PORT}`))
