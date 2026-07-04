// Chooses the data store: PostgreSQL when DATABASE_URL is set (durable cloud DB),
// otherwise a local SQLite file (zero-setup local dev).
import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'
import { makeSqliteStore } from './store/sqlite.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

let store

export async function initStore() {
  if (process.env.DATABASE_URL) {
    // ---- PostgreSQL ----
    const pg = (await import('pg')).default
    const { makePgStore } = await import('./store/pg.js')
    const isLocal = /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL)
    const pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    })
    store = makePgStore(pool)
    await store.init()
    console.log('Data store: PostgreSQL')
  } else {
    // ---- SQLite ----
    const Database = (await import('better-sqlite3')).default
    const dbPath = process.env.DB_PATH || path.join(__dirname, 'gold-loan.db')
    fs.mkdirSync(path.dirname(dbPath), { recursive: true })
    store = makeSqliteStore(new Database(dbPath))
    await store.init()
    console.log('Data store: SQLite (' + dbPath + ')')
  }
  return store
}

export function getStore() {
  if (!store) throw new Error('store not initialized')
  return store
}
