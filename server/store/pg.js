// PostgreSQL implementation of the data store (used when DATABASE_URL is set).
// Same async interface as the SQLite store, so the routes don't change.
import bcrypt from 'bcryptjs'

const DEFAULTS = {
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
  seq: 1,
}

// jsonb columns come back parsed; normalize either shape to a JSON string for writing.
const j = (v) => (v == null ? null : typeof v === 'string' ? v : JSON.stringify(v))
const parse = (v) => (v == null ? null : typeof v === 'string' ? JSON.parse(v) : v)

function rowToLoan(r) {
  return {
    id: r.id,
    no: r.no,
    status: r.status,
    loanDate: r.loan_date,
    interestRate: Number(r.interest_rate),
    ltv: Number(r.ltv),
    grossValue: Number(r.gross_value),
    principal: Number(r.principal),
    customer: {
      name: r.customer_name,
      phone: r.customer_phone,
      idProof: r.customer_id_proof,
      address: r.customer_address,
    },
    items: parse(r.items) || [],
    payments: parse(r.payments) || [],
    closing: parse(r.closing),
    closedDate: r.closed_date,
    createdAt: r.created_at,
  }
}

function mapSettings(s) {
  return {
    shop: { name: s.shop_name, address: s.shop_address, phone: s.shop_phone, license: s.shop_license },
    settings: { interestRate: Number(s.interest_rate), ltv: Number(s.ltv) },
    goldRates: {
      24: Number(s.gold_24),
      '22.5': Number(s.gold_22_5),
      22: Number(s.gold_22),
      18: Number(s.gold_18),
    },
    rateUpdated: s.rate_updated,
    auth: { user: s.auth_user },
    authHash: s.auth_pass_hash,
    seq: s.seq,
  }
}

export function makePgStore(pool) {
  const q = (text, params) => pool.query(text, params)
  const settingsRow = async () => (await q('SELECT * FROM settings WHERE id = 1')).rows[0]

  async function ensureSchema() {
    await q(`
      CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY,
        shop_name TEXT, shop_address TEXT, shop_phone TEXT, shop_license TEXT,
        interest_rate DOUBLE PRECISION, ltv DOUBLE PRECISION,
        gold_24 DOUBLE PRECISION, gold_22_5 DOUBLE PRECISION, gold_22 DOUBLE PRECISION, gold_18 DOUBLE PRECISION,
        rate_updated TEXT, auth_user TEXT, auth_pass_hash TEXT, seq INTEGER
      )`)
    await q(`
      CREATE TABLE IF NOT EXISTS loans (
        id SERIAL PRIMARY KEY,
        no TEXT, status TEXT, loan_date TEXT,
        interest_rate DOUBLE PRECISION, ltv DOUBLE PRECISION, gross_value DOUBLE PRECISION, principal DOUBLE PRECISION,
        customer_name TEXT, customer_phone TEXT, customer_id_proof TEXT, customer_address TEXT,
        items JSONB, payments JSONB, closing JSONB, closed_date TEXT, created_at TEXT
      )`)
  }

  async function seed() {
    await q(
      `INSERT INTO settings (id, shop_name, shop_address, shop_phone, shop_license,
        interest_rate, ltv, gold_24, gold_22_5, gold_22, gold_18, rate_updated,
        auth_user, auth_pass_hash, seq)
       VALUES (1,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
      [
        DEFAULTS.shop_name,
        DEFAULTS.shop_address,
        DEFAULTS.shop_phone,
        DEFAULTS.shop_license,
        DEFAULTS.interest_rate,
        DEFAULTS.ltv,
        DEFAULTS.gold_24,
        DEFAULTS.gold_22_5,
        DEFAULTS.gold_22,
        DEFAULTS.gold_18,
        DEFAULTS.rate_updated,
        DEFAULTS.auth_user,
        bcrypt.hashSync('admin123', 10),
        DEFAULTS.seq,
      ]
    )
  }

  const store = {
    async init() {
      await ensureSchema()
      const existing = await q('SELECT id FROM settings WHERE id = 1')
      if (!existing.rows.length) await seed()
    },

    async getSettings() {
      return mapSettings(await settingsRow())
    },
    async getLoans() {
      return (await q('SELECT * FROM loans ORDER BY id DESC')).rows.map(rowToLoan)
    },
    async getLoan(id) {
      const r = (await q('SELECT * FROM loans WHERE id = $1', [id])).rows[0]
      return r ? rowToLoan(r) : null
    },

    async createLoan(b) {
      // atomic sequence bump: RETURNING gives the new value, so used = seq - 1
      const bumped = await q('UPDATE settings SET seq = seq + 1 WHERE id = 1 RETURNING seq')
      const seq = bumped.rows[0].seq - 1
      const ins = await q(
        `INSERT INTO loans (no,status,loan_date,interest_rate,ltv,gross_value,principal,
          customer_name,customer_phone,customer_id_proof,customer_address,
          items,payments,closing,closed_date,created_at)
         VALUES ($1,'active',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,'[]'::jsonb,NULL,NULL,$12) RETURNING id`,
        [
          'GL-' + String(seq).padStart(4, '0'),
          b.loanDate,
          Number(b.interestRate),
          Number(b.ltv),
          Number(b.grossValue),
          Number(b.principal),
          b.customer?.name || '',
          b.customer?.phone || '',
          b.customer?.idProof || '',
          b.customer?.address || '',
          JSON.stringify(b.items || []),
          b.loanDate,
        ]
      )
      return store.getLoan(ins.rows[0].id)
    },

    async updateLoan(id, u) {
      await q('UPDATE loans SET payments=$1::jsonb, status=$2, closing=$3::jsonb, closed_date=$4 WHERE id=$5', [
        JSON.stringify(u.payments),
        u.status,
        u.closing ? JSON.stringify(u.closing) : null,
        u.closedDate ?? null,
        id,
      ])
      return store.getLoan(id)
    },

    async updateShop(s) {
      await q('UPDATE settings SET shop_name=$1, shop_address=$2, shop_phone=$3, shop_license=$4 WHERE id=1', [
        s.name || '',
        s.address || '',
        s.phone || '',
        s.license || '',
      ])
    },
    async updateSettings(s) {
      await q('UPDATE settings SET interest_rate=$1, ltv=$2 WHERE id=1', [Number(s.interestRate), Number(s.ltv)])
    },
    async updateRates(r, date) {
      await q('UPDATE settings SET gold_24=$1, gold_22_5=$2, gold_22=$3, gold_18=$4, rate_updated=$5 WHERE id=1', [
        Number(r['24']),
        Number(r['22.5']),
        Number(r['22']),
        Number(r['18']),
        date || '',
      ])
    },
    async updateAuth(user, hash) {
      if (hash) await q('UPDATE settings SET auth_user=$1, auth_pass_hash=$2 WHERE id=1', [user, hash])
      else await q('UPDATE settings SET auth_user=$1 WHERE id=1', [user])
    },

    async backup() {
      const settings = await settingsRow()
      const loans = (await q('SELECT * FROM loans ORDER BY id')).rows
      return { settings, loans }
    },
    async restore(data) {
      await q('DELETE FROM loans')
      await q('DELETE FROM settings')
      const s = data.settings
      await q(
        `INSERT INTO settings (id,shop_name,shop_address,shop_phone,shop_license,interest_rate,ltv,
          gold_24,gold_22_5,gold_22,gold_18,rate_updated,auth_user,auth_pass_hash,seq)
         VALUES (1,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [
          s.shop_name,
          s.shop_address,
          s.shop_phone,
          s.shop_license,
          s.interest_rate,
          s.ltv,
          s.gold_24,
          s.gold_22_5,
          s.gold_22,
          s.gold_18,
          s.rate_updated,
          s.auth_user,
          s.auth_pass_hash,
          s.seq,
        ]
      )
      for (const l of data.loans) {
        await q(
          `INSERT INTO loans (id,no,status,loan_date,interest_rate,ltv,gross_value,principal,
            customer_name,customer_phone,customer_id_proof,customer_address,
            items,payments,closing,closed_date,created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14::jsonb,$15::jsonb,$16,$17)`,
          [
            l.id,
            l.no,
            l.status,
            l.loan_date,
            l.interest_rate,
            l.ltv,
            l.gross_value,
            l.principal,
            l.customer_name,
            l.customer_phone,
            l.customer_id_proof,
            l.customer_address,
            j(l.items),
            j(l.payments),
            j(l.closing),
            l.closed_date,
            l.created_at,
          ]
        )
      }
    },
    async reset() {
      await q('DELETE FROM loans')
      await q('DELETE FROM settings')
      await seed()
    },
  }
  return store
}
