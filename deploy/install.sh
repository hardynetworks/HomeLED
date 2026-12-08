#!/usr/bin/env bash
# Installs HomeLED as a service on a Debian-based board (Radxa ROCK 2A with
# Radxa OS / Debian 12 or Armbian; a Raspberry Pi works the same way).
# Run from the cloned repo:  sudo ./deploy/install.sh
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then echo "Run with sudo: sudo ./deploy/install.sh"; exit 1; fi
SRC="$(cd "$(dirname "$0")/.." && pwd)"
APP=/opt/homeled
DATA=/var/lib/homeled

echo "== Installing Node.js"
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 18 ]; then
  apt-get update
  apt-get install -y nodejs npm
fi
node -e 'if (+process.versions.node.split(".")[0] < 18) { console.error("Node 18 or newer is needed, found " + process.version); process.exit(1) }'

echo "== Creating the homeled user and folders"
id homeled >/dev/null 2>&1 || useradd --system --home "$DATA" --shell /usr/sbin/nologin homeled
mkdir -p "$APP" "$DATA"
chown homeled:homeled "$DATA"

echo "== Copying the app to $APP"
if [ "$SRC" != "$APP" ]; then
  cp -r "$SRC/server" "$SRC/shared" "$SRC/public" "$SRC/package.json" "$SRC/package-lock.json" "$APP/"
fi
cd "$APP"
npm ci --omit=dev --no-audit --no-fund

echo "== Starting the service"
cp "$SRC/deploy/homeled.service" /etc/systemd/system/homeled.service
systemctl daemon-reload
systemctl enable --now homeled
systemctl restart homeled

IP="$(hostname -I | awk '{print $1}')"
echo
echo "HomeLED is running. Open http://$IP/ on the Family Hub, a phone or a laptop."
echo "Logs: journalctl -u homeled -f"
