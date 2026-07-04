import express from 'express'
import cors from 'cors'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import db, {
  seedIfEmpty,
  getSettingsRow,
  getAllLoans,
  getLoanRow,
  rowToLoan,
  settingsToApi,
} from './db.js'
import { computeState, round2 } from './interest.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PORT = process.env.PORT || 4000

// persist a JWT secret across restarts
const secretFile = path.join(__dirname, 'secret.txt')
let JWT_SECRET
if (fs.existsSync(secretFile)) {
  JWT_SECRET = fs.readFileSync(secretFile, 'utf8').trim()
} else {
  JWT_SECRET = crypto.randomBytes(32).toString('hex')
  fs.writeFileSync(secretFile, JWT_SECRET)
}

seedIfEmpty()

const app = express()
app.use(cors())
app.use(express.json({ limit: '5mb' }))

// ---- auth middleware ----
function auth(req, res, next) {
  const h = req.headers.authorization || ''
  const token = h.startsWith('Bearer ') ? h.slice(7) : ''
  try {
    jwt.verify(token, JWT_SECRET)
    next()
  } catch {
    res.status(401).json({ error: 'unauthorized' })
  }
}

function loanNo(seq) {
  return 'GL-' + String(seq).padStart(4, '0')
}

// ---- public ----
app.post('/api/login', (req, res) => {
  const { user, pass } = req.body || {}
  const s = getSettingsRow()
  if (user === s.auth_user && bcrypt.compareSync(String(pass || ''), s.auth_pass_hash)) {
    const token = jwt.sign({ user }, JWT_SECRET, { expiresIn: '12h' })
    return res.json({ token, user })
  }
  res.status(401).json({ error: 'Wrong username or password' })
})

app.get('/api/health', (_req, res) => res.json({ ok: true }))

// ---- everything below requires auth ----
app.use('/api', auth)

app.get('/api/bootstrap', (_req, res) => {
  const s = getSettingsRow()
  res.json({ ...settingsToApi(s), loans: getAllLoans() })
})

app.post('/api/loans', (req, res) => {
  const b = req.body || {}
  const tx = db.transaction(() => {
    const s = getSettingsRow()
    const seq = s.seq
    const info = db
      .prepare(
        `INSERT INTO loans (no, status, loan_date, interest_rate, ltv, gross_value, principal,
          customer_name, customer_phone, customer_id_proof, customer_address,
          items, payments, closing, closed_date, created_at)
         VALUES (@no,'active',@loan_date,@interest_rate,@ltv,@gross_value,@principal,
          @customer_name,@customer_phone,@customer_id_proof,@customer_address,
          @items,'[]',NULL,NULL,@created_at)`
      )
      .run({
        no: loanNo(seq),
        loan_date: b.loanDate,
        interest_rate: Number(b.interestRate),
        ltv: Number(b.ltv),
        gross_value: Number(b.grossValue),
        principal: Number(b.principal),
        customer_name: b.customer?.name || '',
        customer_phone: b.customer?.phone || '',
        customer_id_proof: b.customer?.idProof || '',
        customer_address: b.customer?.address || '',
        items: JSON.stringify(b.items || []),
        created_at: b.loanDate,
      })
    db.prepare('UPDATE settings SET seq = ? WHERE id = 1').run(seq + 1)
    return info.lastInsertRowid
  })
  const id = tx()
  res.json(rowToLoan(getLoanRow(id)))
})

app.post('/api/loans/:id/payments', (req, res) => {
  const row = getLoanRow(Number(req.params.id))
  if (!row) return res.status(404).json({ error: 'not found' })
  const loan = rowToLoan(row)
  if (loan.status !== 'active') return res.status(400).json({ error: 'loan already closed' })

  const { date, amount } = req.body || {}
  const amt = Number(amount)
  if (!date || !amt || amt <= 0) return res.status(400).json({ error: 'invalid payment' })

  const st = computeState(loan, date)
  if (amt > st.totalDue + 0.5) return res.status(400).json({ error: 'amount exceeds total due' })

  const interestPart = round2(Math.min(amt, st.interestDue))
  const rec = {
    date,
    amount: round2(amt),
    type: 'part',
    interestPart,
    principalPart: round2(amt - interestPart),
  }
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

  db.prepare(
    'UPDATE loans SET payments=?, status=?, closing=?, closed_date=? WHERE id=?'
  ).run(JSON.stringify(payments), status, closing ? JSON.stringify(closing) : null, closedDate, loan.id)

  res.json(rowToLoan(getLoanRow(loan.id)))
})

app.post('/api/loans/:id/redeem', (req, res) => {
  const row = getLoanRow(Number(req.params.id))
  if (!row) return res.status(404).json({ error: 'not found' })
  const loan = rowToLoan(row)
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
  const payments = [...loan.payments, rec]

  db.prepare(
    'UPDATE loans SET payments=?, status=?, closing=?, closed_date=? WHERE id=?'
  ).run(JSON.stringify(payments), 'closed', JSON.stringify(closing), date, loan.id)

  res.json({ loan: rowToLoan(getLoanRow(loan.id)), state: st })
})

app.put('/api/shop', (req, res) => {
  const b = req.body || {}
  db.prepare(
    'UPDATE settings SET shop_name=?, shop_address=?, shop_phone=?, shop_license=? WHERE id=1'
  ).run(b.name || '', b.address || '', b.phone || '', b.license || '')
  res.json({ ok: true })
})

app.put('/api/settings', (req, res) => {
  const b = req.body || {}
  db.prepare('UPDATE settings SET interest_rate=?, ltv=? WHERE id=1').run(
    Number(b.interestRate),
    Number(b.ltv)
  )
  res.json({ ok: true })
})

app.put('/api/gold-rates', (req, res) => {
  const r = req.body?.rates || {}
  db.prepare(
    'UPDATE settings SET gold_24=?, gold_22_5=?, gold_22=?, gold_18=?, rate_updated=? WHERE id=1'
  ).run(Number(r['24']), Number(r['22.5']), Number(r['22']), Number(r['18']), req.body?.date || '')
  res.json({ ok: true })
})

app.put('/api/auth', (req, res) => {
  const b = req.body || {}
  if (!b.user) return res.status(400).json({ error: 'username required' })
  if (b.pass) {
    db.prepare('UPDATE settings SET auth_user=?, auth_pass_hash=? WHERE id=1').run(
      b.user,
      bcrypt.hashSync(String(b.pass), 10)
    )
  } else {
    db.prepare('UPDATE settings SET auth_user=? WHERE id=1').run(b.user)
  }
  res.json({ ok: true })
})

app.get('/api/backup', (_req, res) => {
  const s = getSettingsRow()
  res.json({ settings: s, loans: db.prepare('SELECT * FROM loans ORDER BY id').all() })
})

app.post('/api/restore', (req, res) => {
  const data = req.body || {}
  if (!data.settings || !Array.isArray(data.loans))
    return res.status(400).json({ error: 'invalid backup' })
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM loans').run()
    db.prepare('DELETE FROM settings').run()
    const s = data.settings
    db.prepare(
      `INSERT INTO settings (id, shop_name, shop_address, shop_phone, shop_license, interest_rate, ltv,
        gold_24, gold_22_5, gold_22, gold_18, rate_updated, auth_user, auth_pass_hash, seq)
       VALUES (1,@shop_name,@shop_address,@shop_phone,@shop_license,@interest_rate,@ltv,
        @gold_24,@gold_22_5,@gold_22,@gold_18,@rate_updated,@auth_user,@auth_pass_hash,@seq)`
    ).run(s)
    const ins = db.prepare(
      `INSERT INTO loans (id, no, status, loan_date, interest_rate, ltv, gross_value, principal,
        customer_name, customer_phone, customer_id_proof, customer_address,
        items, payments, closing, closed_date, created_at)
       VALUES (@id,@no,@status,@loan_date,@interest_rate,@ltv,@gross_value,@principal,
        @customer_name,@customer_phone,@customer_id_proof,@customer_address,
        @items,@payments,@closing,@closed_date,@created_at)`
    )
    for (const l of data.loans) ins.run(l)
  })
  tx()
  res.json({ ok: true })
})

app.post('/api/reset', (_req, res) => {
  db.prepare('DELETE FROM loans').run()
  db.prepare('DELETE FROM settings').run()
  seedIfEmpty()
  res.json({ ok: true })
})

// ---- serve the built frontend in production (single-process deploy) ----
const distDir = path.join(__dirname, '..', 'dist')
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir))
  app.get('*', (_req, res) => res.sendFile(path.join(distDir, 'index.html')))
}

app.listen(PORT, () => {
  console.log(`Gold Loan API running on http://localhost:${PORT}`)
})
