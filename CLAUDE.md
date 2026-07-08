# lucien_app — le lutin

Household task manager for Damien & Lucie: tasks, expenses, calendar, meals, rewards.
Mobile-first. No auth (single household, LAN only).

## Stack

Node.js (≥20) + Express + EJS templates + SQLite (`better-sqlite3`) + vanilla JS/CSS.
Process manager: **systemd** (`lucien.service`) in production, running as user `damien`.

## Run

```bash
npm install
npm run dev          # dev with --watch → http://localhost:3000
npm start            # production, foreground (no watch)
```

## Production (systemd + Tailscale)

Runs as `lucien.service` on port 3000. Reachable over Tailscale (tailnet only —
no auth) at:
- `https://the-damiverse.taild8d00f.ts.net:8443/` — pretty HTTPS name. On a
  dedicated port because the `:443` root is claimed by capital_command
  (`tailscale serve` → nginx :3031 → Reflex :3030). Set via
  `tailscale serve --bg --https=8443 http://127.0.0.1:3000` (re-asserted by the installer).
- `http://100.115.107.24:3000` — raw Tailscale IP (works with no serve mapping).

```bash
sudo bash infra/install-lucien.sh    # (re)install + start the unit (idempotent)
systemctl status lucien.service
journalctl -u lucien.service -f      # logs
sudo systemctl restart lucien.service
```

systemd does not source nvm, so `infra/lucien.service` pins the absolute nvm Node
path. If Node is upgraded, update `ExecStart` there and re-run the installer.
After changing app code, `sudo systemctl restart lucien.service`.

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
