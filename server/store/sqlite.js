// SQLite implementation of the data store (local dev / no DATABASE_URL).
// All methods are async so the routes work identically against Postgres.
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

function rowToLoan(r) {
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

function mapSettings(s) {
  return {
    shop: { name: s.shop_name, address: s.shop_address, phone: s.shop_phone, license: s.shop_license },
    settings: { interestRate: s.interest_rate, ltv: s.ltv },
    goldRates: { 24: s.gold_24, '22.5': s.gold_22_5, 22: s.gold_22, 18: s.gold_18 },
    rateUpdated: s.rate_updated,
    auth: { user: s.auth_user },
    authHash: s.auth_pass_hash,
    seq: s.seq,
  }
}

export function makeSqliteStore(db) {
  db.pragma('journal_mode = WAL')
  const settingsRow = () => db.prepare('SELECT * FROM settings WHERE id = 1').get()
  const loanRow = (id) => db.prepare('SELECT * FROM loans WHERE id = ?').get(id)

  const ensureSchema = () => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        shop_name TEXT, shop_address TEXT, shop_phone TEXT, shop_license TEXT,
        interest_rate REAL, ltv REAL,
        gold_24 REAL, gold_22_5 REAL, gold_22 REAL, gold_18 REAL,
        rate_updated TEXT, auth_user TEXT, auth_pass_hash TEXT, seq INTEGER
      );
      CREATE TABLE IF NOT EXISTS loans (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        no TEXT, status TEXT, loan_date TEXT,
        interest_rate REAL, ltv REAL, gross_value REAL, principal REAL,
        customer_name TEXT, customer_phone TEXT, customer_id_proof TEXT, customer_address TEXT,
        items TEXT, payments TEXT, closing TEXT, closed_date TEXT, created_at TEXT
      );
    `)
  }
  const seed = () => {
    db.prepare(
      `INSERT INTO settings (id, shop_name, shop_address, shop_phone, shop_license,
        interest_rate, ltv, gold_24, gold_22_5, gold_22, gold_18, rate_updated,
        auth_user, auth_pass_hash, seq)
       VALUES (1,@shop_name,@shop_address,@shop_phone,@shop_license,@interest_rate,@ltv,
        @gold_24,@gold_22_5,@gold_22,@gold_18,@rate_updated,@auth_user,@auth_pass_hash,@seq)`
    ).run({ ...DEFAULTS, auth_pass_hash: bcrypt.hashSync('admin123', 10) })
  }

  const store = {
    async init() {
      ensureSchema()
      if (!settingsRow()) seed()
    },

    async getSettings() {
      return mapSettings(settingsRow())
    },
    async getLoans() {
      return db.prepare('SELECT * FROM loans ORDER BY id DESC').all().map(rowToLoan)
    },
    async getLoan(id) {
      const r = loanRow(id)
      return r ? rowToLoan(r) : null
    },

    async createLoan(b) {
      const id = db.transaction(() => {
        const seq = settingsRow().seq
        const info = db
          .prepare(
            `INSERT INTO loans (no,status,loan_date,interest_rate,ltv,gross_value,principal,
              customer_name,customer_phone,customer_id_proof,customer_address,
              items,payments,closing,closed_date,created_at)
             VALUES (@no,'active',@loan_date,@interest_rate,@ltv,@gross_value,@principal,
              @customer_name,@customer_phone,@customer_id_proof,@customer_address,
              @items,'[]',NULL,NULL,@created_at)`
          )
          .run({
            no: 'GL-' + String(seq).padStart(4, '0'),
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
      })()
      return store.getLoan(id)
    },

    async updateLoan(id, u) {
      db.prepare('UPDATE loans SET payments=?, status=?, closing=?, closed_date=? WHERE id=?').run(
        JSON.stringify(u.payments),
        u.status,
        u.closing ? JSON.stringify(u.closing) : null,
        u.closedDate ?? null,
        id
      )
      return store.getLoan(id)
    },

    async updateShop(s) {
      db.prepare('UPDATE settings SET shop_name=?, shop_address=?, shop_phone=?, shop_license=? WHERE id=1').run(
        s.name || '',
        s.address || '',
        s.phone || '',
        s.license || ''
      )
    },
    async updateSettings(s) {
      db.prepare('UPDATE settings SET interest_rate=?, ltv=? WHERE id=1').run(Number(s.interestRate), Number(s.ltv))
    },
    async updateRates(r, date) {
      db.prepare('UPDATE settings SET gold_24=?, gold_22_5=?, gold_22=?, gold_18=?, rate_updated=? WHERE id=1').run(
        Number(r['24']),
        Number(r['22.5']),
        Number(r['22']),
        Number(r['18']),
        date || ''
      )
    },
    async updateAuth(user, hash) {
      if (hash) db.prepare('UPDATE settings SET auth_user=?, auth_pass_hash=? WHERE id=1').run(user, hash)
      else db.prepare('UPDATE settings SET auth_user=? WHERE id=1').run(user)
    },

    async backup() {
      return {
        settings: settingsRow(),
        loans: db.prepare('SELECT * FROM loans ORDER BY id').all(),
      }
    },
    async restore(data) {
      db.transaction(() => {
        db.prepare('DELETE FROM loans').run()
        db.prepare('DELETE FROM settings').run()
        db.prepare(
          `INSERT INTO settings (id,shop_name,shop_address,shop_phone,shop_license,interest_rate,ltv,
            gold_24,gold_22_5,gold_22,gold_18,rate_updated,auth_user,auth_pass_hash,seq)
           VALUES (1,@shop_name,@shop_address,@shop_phone,@shop_license,@interest_rate,@ltv,
            @gold_24,@gold_22_5,@gold_22,@gold_18,@rate_updated,@auth_user,@auth_pass_hash,@seq)`
        ).run(data.settings)
        const ins = db.prepare(
          `INSERT INTO loans (id,no,status,loan_date,interest_rate,ltv,gross_value,principal,
            customer_name,customer_phone,customer_id_proof,customer_address,
            items,payments,closing,closed_date,created_at)
           VALUES (@id,@no,@status,@loan_date,@interest_rate,@ltv,@gross_value,@principal,
            @customer_name,@customer_phone,@customer_id_proof,@customer_address,
            @items,@payments,@closing,@closed_date,@created_at)`
        )
        for (const l of data.loans) ins.run(l)
      })()
    },
    async reset() {
      db.prepare('DELETE FROM loans').run()
      db.prepare('DELETE FROM settings').run()
      seed()
    },
  }
  return store
}
