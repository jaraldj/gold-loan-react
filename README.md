# Gold Loan Management — React + Node

An internal staff tool for a gold-loan (pledge) shop.

- **Frontend:** React + Vite
- **Backend:** Node.js + Express
- **Database:** PostgreSQL when `DATABASE_URL` is set (durable cloud DB); SQLite file locally

Staff enter a customer and their gold, the system gives a loan; when the customer
returns, staff search by name/phone and the interest is calculated automatically by date.

---

## First-time setup

Install [Node.js](https://nodejs.org) 18+ once, then in this folder:

```bash
npm run setup     # installs both frontend and backend dependencies
```

## Run it — development (two live servers)

```bash
npm run dev:all   # starts the API (:4000) and the web app (:5173) together
```

Open **http://localhost:5173**. Login: **admin / admin123** (change it in Settings).

> The web app talks to the API through a proxy, so you only open one URL.
> You can also run them separately: `npm run server` and, in another terminal, `npm run dev`.

## Run it — production (one server)

```bash
npm run build     # bundles the web app into dist/
npm run server    # Node serves BOTH the app and the API on one port
```

Open **http://localhost:4000**. This is the simplest way to run it on a shop PC —
a single command, one address for every device on the shop's network.

---

## Architecture

```
Browser (React)  ──HTTP /api──▶  Node/Express  ──▶  SQLite file (gold-loan.db)
     src/                            server/            server/gold-loan.db
```

| Part | Location |
|------|----------|
| React pages | `src/pages/*.jsx` |
| API client | `src/lib/api.js` |
| App state (calls the API) | `src/store/useStore.jsx` |
| Interest engine (frontend display) | `src/lib/interest.js` |
| Express API + routes | `server/index.js` |
| Database schema + access | `server/db.js` |
| Interest engine (server, source of truth) | `server/interest.js` |

- Login uses a **JWT token**; the shop password is stored **hashed** (bcrypt) in the database.
- Interest allocation for payments/redemptions is computed **on the server**, so the
  numbers are authoritative and consistent for every device.

## Interest formula

Simple interest at the monthly rate, counted by actual days:

```
interest = principal × (rate% / 100) × (days ÷ 30)
```

Part payments settle interest first, then reduce the principal (reducing balance).
No penalty is applied.

## Data & backup

- **Cloud (Postgres):** set `DATABASE_URL` and data lives in the Postgres database.
- **Local (SQLite):** data lives in **`server/gold-loan.db`**; copy it to back up.
- **Settings → Backup Data** downloads a full snapshot any time; **Restore** loads one back.
- Because the data is on the server (not each browser), **multiple staff and devices
  share the same live loans** — point them at the server's address.
- See **`DEPLOY.md`** for the full Render + Vercel + Postgres deployment guide.

## Reset

To wipe everything and start fresh: **Settings → Erase all data**, or delete
`server/gold-loan.db*` and restart the server (it re-seeds defaults).
