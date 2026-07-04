import Database from 'better-sqlite3'
import bcrypt from 'bcryptjs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const db = new Database(path.join(__dirname, 'gold-loan.db'))
db.pragma('journal_mode = WAL')

db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    shop_name TEXT, shop_address TEXT, shop_phone TEXT, shop_license TEXT,
    interest_rate REAL, ltv REAL,
    gold_24 REAL, gold_22_5 REAL, gold_22 REAL, gold_18 REAL,
    rate_updated TEXT,
    auth_user TEXT, auth_pass_hash TEXT,
    seq INTEGER
  );
  CREATE TABLE IF NOT EXISTS loans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    no TEXT, status TEXT, loan_date TEXT,
    interest_rate REAL, ltv REAL, gross_value REAL, principal REAL,
    customer_name TEXT, customer_phone TEXT, customer_id_proof TEXT, customer_address TEXT,
    items TEXT, payments TEXT, closing TEXT, closed_date TEXT, created_at TEXT
  );
`)

export function seedIfEmpty() {
  const row = db.prepare('SELECT id FROM settings WHERE id = 1').get()
  if (row) return
  db.prepare(
    `INSERT INTO settings (id, shop_name, shop_address, shop_phone, shop_license,
      interest_rate, ltv, gold_24, gold_22_5, gold_22, gold_18, rate_updated,
      auth_user, auth_pass_hash, seq)
     VALUES (1, @shop_name, @shop_address, @shop_phone, @shop_license,
      @interest_rate, @ltv, @gold_24, @gold_22_5, @gold_22, @gold_18, @rate_updated,
      @auth_user, @auth_pass_hash, @seq)`
  ).run({
    shop_name: 'Sri Lakshmi Gold Finance',
    shop_address: '123 Main Bazaar Road, Chennai',
    shop_phone: '+91 98765 43210',
    shop_license: 'GL/2026/001',
    interest_rate: 2,
    ltv: 75,
    gold_24: 7000,
    gold_22_5: 6560,
    gold_22: 6420,
    gold_18: 5250,
    rate_updated: '',
    auth_user: 'admin',
    auth_pass_hash: bcrypt.hashSync('admin123', 10),
    seq: 1,
  })
}

// ---- mappers ----
export function rowToLoan(r) {
  return {
    id: r.id,
    no: r.no,
    status: r.status,
    loanDate: r.loan_date,
    interestRate: r.interest_rate,
    ltv: r.ltv,
    grossValue: r.gross_value,
    principal: r.principal,
    customer: {
      name: r.customer_name,
      phone: r.customer_phone,
      idProof: r.customer_id_proof,
      address: r.customer_address,
    },
    items: JSON.parse(r.items || '[]'),
    payments: JSON.parse(r.payments || '[]'),
    closing: r.closing ? JSON.parse(r.closing) : null,
    closedDate: r.closed_date,
    createdAt: r.created_at,
  }
}

export function settingsToApi(s) {
  return {
    shop: { name: s.shop_name, address: s.shop_address, phone: s.shop_phone, license: s.shop_license },
    settings: { interestRate: s.interest_rate, ltv: s.ltv },
    goldRates: { 24: s.gold_24, '22.5': s.gold_22_5, 22: s.gold_22, 18: s.gold_18 },
    rateUpdated: s.rate_updated,
    auth: { user: s.auth_user },
  }
}

export function getSettingsRow() {
  return db.prepare('SELECT * FROM settings WHERE id = 1').get()
}

export function getAllLoans() {
  return db.prepare('SELECT * FROM loans ORDER BY id DESC').all().map(rowToLoan)
}

export function getLoanRow(id) {
  return db.prepare('SELECT * FROM loans WHERE id = ?').get(id)
}

export default db
