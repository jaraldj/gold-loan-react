# Deploy guide — Gold Loan app

Your setup: **frontend on Vercel**, **backend on Render**. They live on two web
addresses and talk over HTTPS.

```
Vercel (React UI)                         Render (Node API + database)
https://goldloan-rosy.vercel.app   ──▶    https://goldloan.onrender.com/api
```

---

## Fastest fix (make the live site work in ~3 minutes, no code)

Your backend already runs. The only thing missing is telling the frontend where it is.

1. Vercel → your project → **Settings → Environment Variables**
2. Add: **`VITE_API_URL`** = **`https://goldloan.onrender.com/api`**
3. **Deployments → Redeploy** (Vite bakes this in at build time — you must redeploy).

Open `https://goldloan-rosy.vercel.app/#/login`, log in with **admin / admin123**. Done.

> ⚠️ On Render's **free** plan the data is **not permanent** — it resets on each
> redeploy and when the service sleeps. Great for testing; see "Durable data" below
> before using it for a real shop.

---

## Full setup from the updated code (recommended)

The updated project already contains everything (a `.env.production`, a `render.yaml`
blueprint, locked CORS, env-based secret). Steps:

### 1. Put the code on GitHub
From inside the project folder:
```bash
git init
git add .
git commit -m "Gold Loan app"
git branch -M main
git remote add origin https://github.com/<you>/<your-repo>.git
git push -u origin main
```
(A `git init` + commit is already done for you — you only need the last three lines
with your own empty GitHub repo URL.)

### 2. Backend on Render
Easiest — use the blueprint:
- Render → **New → Blueprint** → connect this repo → **Apply**.
- It reads `render.yaml`: builds the `server/` folder, generates `JWT_SECRET`, and
  sets `CORS_ORIGIN` to your Vercel domain.

Or configure a Web Service manually:
| Setting | Value |
|---------|-------|
| Root Directory | `server` |
| Build Command | `npm install` |
| Start Command | `node index.js` |
| Env var `CORS_ORIGIN` | `https://goldloan-rosy.vercel.app` |
| Env var `JWT_SECRET` | any long random string |

### 3. Frontend on Vercel
- Vercel → **New Project** → import the same repo.
- Framework: **Vite**. Build: `npm run build`. Output: `dist`.
- The API URL is already in `.env.production`, so no dashboard env var is needed.
  (If your Render URL differs, edit `.env.production` and push.)

### 4. Check it
- `https://goldloan.onrender.com/api/health` → `{"ok":true}`
- `https://goldloan-rosy.vercel.app/#/login` → log in **admin / admin123**

---

## Durable data with PostgreSQL (recommended, already built in)

The backend now uses **PostgreSQL automatically when a `DATABASE_URL` is set**, and
falls back to a local SQLite file when it isn't. So local dev needs no setup, and the
cloud gets a permanent database.

**Easiest — the Blueprint provisions the database for you:**
- Render → **New → Blueprint** → pick this repo → **Apply**.
- `render.yaml` creates a free Postgres **and** wires `DATABASE_URL` into the API
  automatically. On first boot the app creates its tables and seeds the default login.

**Or attach a database manually:**
1. Render → **New → PostgreSQL** (free) → create it.
2. Copy its **Internal Connection String**.
3. On your API service → **Environment** → add `DATABASE_URL` = that string. Save (it redeploys).

> ⚠️ Render's **free** Postgres is deleted after ~30 days. For a permanent free
> database, create one at **neon.tech** or **supabase.com** and paste its connection
> string into `DATABASE_URL` instead — no code change needed.

Other options if you prefer:
- **Run the backend on the shop PC** — SQLite file stays local; no cloud DB.
- **Render Persistent Disk + SQLite** — paid instance, disk at `/var/data`, set
  `DB_PATH=/var/data/gold-loan.db`.

---

## Environment variables reference

**Backend (Render)** — see `server/.env.example`
| Var | Purpose |
|-----|---------|
| `DATABASE_URL` | PostgreSQL connection string → durable data. Unset = local SQLite |
| `JWT_SECRET` | Signs login tokens; set so logins survive redeploys |
| `CORS_ORIGIN` | Which website may call the API (your Vercel URL) |
| `DB_PATH` | (SQLite only) point the file at a persistent disk |
| `PORT` | Set automatically by Render |

**Frontend (Vercel)** — in `.env.production`
| Var | Purpose |
|-----|---------|
| `VITE_API_URL` | The backend API base URL, e.g. `https://goldloan.onrender.com/api` |
