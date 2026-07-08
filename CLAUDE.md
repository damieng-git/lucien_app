# lucien_app — le lutin

Household task manager for Damien & Lucie: tasks, expenses, calendar, meals, rewards.
Mobile-first. No auth (single household, LAN only).

## Stack

Node.js (≥20) + Express + EJS templates + SQLite (`better-sqlite3`) + vanilla JS/CSS.
Process manager: **pm2** in production.

## Run

```bash
npm install
npm run dev          # dev with --watch → http://localhost:3000
npm start            # production (no watch)
pm2 start src/server.js --name lucien   # prod via pm2
```

## Layout

```
src/
  server.js          # Express entrypoint
  db.js              # SQLite connection + auto-migrations
  helpers.js         # Shared route helpers
  routes/            # pages.js (EJS routes) + one file per API domain
  services/          # notifications, weather
  migrations/        # Incremental SQL migrations (001_initial.sql … 007_*.sql)
views/               # EJS templates (layout.ejs is the shared shell)
public/css/          # base, layout, components, tasks, calendar
public/js/           # one file per page (app.js = shared)
data/household.db    # SQLite DB — created on first launch, gitignored
```

## Key rules

- All data mutations go through API routes (`/api/*`); EJS routes are read-only renders.
- Migrations in `src/migrations/` are append-only — never edit existing migration files.
- `src/db.js` auto-runs all migrations on startup; no manual migration step needed.
- `node_modules/` and `data/` are gitignored — do not commit them.
