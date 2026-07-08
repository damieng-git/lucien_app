#!/usr/bin/env bash
# Install the Lutin (lucien_app) Express dashboard as a system-level systemd
# service (runs as user damien), replacing the old pm2-managed process.
#
# Idempotent: rebuilds the native SQLite binding for the current Node, removes
# any pm2 process, installs the unit, (re)starts the service.
# Run once from the repo root:  sudo bash infra/install-lucien.sh
#
# Prereq on this host: nvm Node v22 at /home/damien/.nvm/versions/node/v22.22.3.
# If that path changes, update infra/lucien.service (ExecStart) and NODE_BIN below.
set -euo pipefail

REPO=/home/damien/damiverse_apps/lucien_app
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVICE=lucien.service
NODE_BIN=/home/damien/.nvm/versions/node/v22.22.3/bin

if [[ $EUID -ne 0 ]]; then
  echo "ERROR: run as root (sudo bash $0)"
  exit 1
fi

echo "==> Installing deps + rebuilding native SQLite binding for current Node"
sudo -u damien env PATH="$NODE_BIN:$PATH" npm --prefix "$REPO" install

echo "==> Removing any pm2-managed instance (old process manager)"
sudo -u damien env PATH="$NODE_BIN:$PATH" pm2 delete lucien 2>/dev/null || true
sudo -u damien env PATH="$NODE_BIN:$PATH" pm2 save --force 2>/dev/null || true

echo "==> Installing systemd unit"
cp "$SCRIPT_DIR/$SERVICE" /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now "$SERVICE"

echo "==> Ensuring Tailscale HTTPS name on :8443 -> :3000"
# The :443 root is claimed by capital_command (-> nginx :3031 -> reflex :3030),
# so lutin gets its pretty HTTPS name on a dedicated port. Tailnet only.
# Idempotent: re-running just re-asserts the same mapping.
tailscale serve --bg --https=8443 http://127.0.0.1:3000

echo ""
echo "Done. Service status:"
systemctl status "$SERVICE" --no-pager || true
echo ""
echo "App:      https://the-damiverse.taild8d00f.ts.net:8443/   (Tailscale HTTPS)"
echo "          http://100.115.107.24:3000   (Tailscale IP) / http://localhost:3000 (local)"
echo "Logs:     journalctl -u $SERVICE -f"
echo "Restart:  sudo systemctl restart $SERVICE"
echo "Stop:     sudo systemctl disable --now $SERVICE"
