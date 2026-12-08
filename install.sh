#!/usr/bin/env bash
# HomeLED installer for a fresh Armbian / Debian / Ubuntu board (built for the
# Radxa ROCK 2A on Armbian Minimal). Installs everything the app needs, pulls
# the app from GitHub, and runs it as a service that starts on boot.
#
#   Install or update:
#     curl -fsSL https://raw.githubusercontent.com/hardynetworks/HomeLED/main/install.sh | sudo bash
#
#   Choose the web port (default 80):
#     curl -fsSL https://raw.githubusercontent.com/hardynetworks/HomeLED/main/install.sh | sudo bash -s -- --port 8080
#
#   Other options: --branch NAME, --yes (no questions), --uninstall [--purge], --help
#
# Running it again updates the app and keeps your settings, photo and port.
set -euo pipefail

REPO_URL="${HOMELED_REPO:-https://github.com/hardynetworks/HomeLED.git}"
BRANCH="main"
APP_DIR="/opt/homeled"
DATA_DIR="/var/lib/homeled"
ENV_FILE="/etc/default/homeled"
UNIT_FILE="/etc/systemd/system/homeled.service"
SERVICE_USER="homeled"
NODE_MIN=18
PORT=""
ASSUME_YES=0
ACTION="install"
PURGE=0

say()  { printf '\033[1;36m==>\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33mWarning:\033[0m %s\n' "$*" >&2; }
die()  { printf '\033[1;31mError:\033[0m %s\n' "$*" >&2; exit 1; }

usage() {
  sed -n '2,15p' "$0" 2>/dev/null | sed 's/^# \{0,1\}//' || true
  cat <<EOF

Options:
  -p, --port N       Web port for the app (1-65535). Default: 80, or the port
                     already in use by an earlier install.
  -b, --branch NAME  Git branch to install. Default: main.
  -y, --yes          Don't ask anything; use defaults or the given options.
      --uninstall    Stop and remove the app. Keeps settings unless --purge.
      --purge        With --uninstall, also delete settings, photo and the
                     $SERVICE_USER user.
  -h, --help         Show this help.
EOF
}

while [ $# -gt 0 ]; do
  case "$1" in
    -p|--port)   [ $# -ge 2 ] || die "--port needs a number"; PORT="$2"; shift 2 ;;
    --port=*)    PORT="${1#*=}"; shift ;;
    -b|--branch) [ $# -ge 2 ] || die "--branch needs a name"; BRANCH="$2"; shift 2 ;;
    --branch=*)  BRANCH="${1#*=}"; shift ;;
    -y|--yes)    ASSUME_YES=1; shift ;;
    --uninstall) ACTION="uninstall"; shift ;;
    --purge)     PURGE=1; shift ;;
    -h|--help)   usage; exit 0 ;;
    *)           die "Unknown option: $1 (see --help)" ;;
  esac
done

[ "$(id -u)" -eq 0 ] || die "Run as root, e.g.: curl -fsSL <url> | sudo bash"
command -v apt-get >/dev/null || die "This installer needs a Debian-based system (Armbian, Debian, Ubuntu)."
command -v systemctl >/dev/null || die "This installer needs systemd."

# ---------------------------------------------------------------- uninstall
if [ "$ACTION" = "uninstall" ]; then
  say "Stopping and removing HomeLED"
  systemctl disable --now homeled 2>/dev/null || true
  rm -f "$UNIT_FILE" "$ENV_FILE"
  systemctl daemon-reload
  rm -rf "$APP_DIR"
  if [ "$PURGE" -eq 1 ]; then
    rm -rf "$DATA_DIR"
    id "$SERVICE_USER" >/dev/null 2>&1 && userdel "$SERVICE_USER" 2>/dev/null || true
    say "Removed the app, its settings and the $SERVICE_USER user."
  else
    say "Removed the app. Your settings and photo are still in $DATA_DIR (use --purge to delete them)."
  fi
  exit 0
fi

# ---------------------------------------------------------------- port
CURRENT_PORT=""
if [ -f "$ENV_FILE" ]; then
  CURRENT_PORT="$(sed -n 's/^PORT=\([0-9]*\).*/\1/p' "$ENV_FILE" | head -n1)"
fi
DEFAULT_PORT="${CURRENT_PORT:-80}"

if [ -z "$PORT" ] && [ "$ASSUME_YES" -eq 0 ] && [ -r /dev/tty ] && { : </dev/tty; } 2>/dev/null; then
  # Piped through curl, stdin is the script itself, so ask on the terminal.
  printf 'Web port for HomeLED [%s]: ' "$DEFAULT_PORT" >/dev/tty
  read -r PORT </dev/tty || PORT=""
fi
PORT="${PORT:-$DEFAULT_PORT}"
case "$PORT" in ''|*[!0-9]*) die "Port must be a number, got '$PORT'" ;; esac
[ "$PORT" -ge 1 ] && [ "$PORT" -le 65535 ] || die "Port must be between 1 and 65535, got $PORT"

# ---------------------------------------------------------------- packages
say "Installing system packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq git curl ca-certificates iproute2 >/dev/null

if command -v ss >/dev/null; then
  holder="$(ss -Hltnp "sport = :$PORT" 2>/dev/null | head -n1 || true)"
  if [ -n "$holder" ] && ! printf '%s' "$holder" | grep -q 'node'; then
    die "Port $PORT is already used by another program:
  $holder
Pick another port, e.g. --port 8080"
  fi
fi

node_major() { command -v node >/dev/null && node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0; }

if [ "$(node_major)" -lt "$NODE_MIN" ]; then
  say "Installing Node.js"
  apt-get install -y -qq nodejs npm >/dev/null 2>&1 || true
fi
if [ "$(node_major)" -lt "$NODE_MIN" ]; then
  say "The system's Node.js is too old; installing Node.js 22 from NodeSource"
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null
  apt-get install -y -qq nodejs >/dev/null
fi
[ "$(node_major)" -ge "$NODE_MIN" ] || die "Could not install Node.js $NODE_MIN or newer."
command -v npm >/dev/null || apt-get install -y -qq npm >/dev/null
say "Node.js $(node -v), npm $(npm -v)"

# ---------------------------------------------------------------- app
id "$SERVICE_USER" >/dev/null 2>&1 || useradd --system --home "$DATA_DIR" --shell /usr/sbin/nologin "$SERVICE_USER"
mkdir -p "$DATA_DIR"
chown "$SERVICE_USER:$SERVICE_USER" "$DATA_DIR"
chmod 750 "$DATA_DIR"

if [ -d "$APP_DIR/.git" ]; then
  say "Updating HomeLED ($BRANCH)"
  git -C "$APP_DIR" fetch -q --depth 1 origin "$BRANCH"
  git -C "$APP_DIR" checkout -q -B "$BRANCH" FETCH_HEAD
  git -C "$APP_DIR" reset -q --hard FETCH_HEAD
  git -C "$APP_DIR" clean -qfd -e node_modules
else
  if [ -e "$APP_DIR" ]; then
    old="$APP_DIR.old-$(date +%Y%m%d%H%M%S)"
    warn "$APP_DIR exists but isn't a git checkout; moving it to $old"
    mv "$APP_DIR" "$old"
  fi
  say "Downloading HomeLED ($BRANCH)"
  git clone -q --depth 1 --branch "$BRANCH" "$REPO_URL" "$APP_DIR"
fi
say "Installed version $(git -C "$APP_DIR" log -1 --format='%h, %cd' --date=short)"

say "Installing app dependencies"
( cd "$APP_DIR" && npm ci --omit=dev --no-audit --no-fund --loglevel=error )

# ---------------------------------------------------------------- service
say "Setting up the homeled service on port $PORT"
cat >"$ENV_FILE" <<EOF
# HomeLED settings. Change PORT here, then: sudo systemctl restart homeled
PORT=$PORT
HOMELED_DATA=$DATA_DIR
NODE_ENV=production
EOF

cat >"$UNIT_FILE" <<EOF
[Unit]
Description=HomeLED eave light controller
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=$SERVICE_USER
WorkingDirectory=$APP_DIR
EnvironmentFile=$ENV_FILE
ExecStart=$(command -v node) server/index.js
Restart=always
RestartSec=3
# Lets the app use ports below 1024 (like 80) without running as root.
AmbientCapabilities=CAP_NET_BIND_SERVICE
NoNewPrivileges=true
ProtectSystem=strict
ReadWritePaths=$DATA_DIR
ProtectHome=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable -q homeled
systemctl restart homeled

say "Waiting for the app to start"
ok=0
for _ in $(seq 1 20); do
  if curl -fs -o /dev/null "http://127.0.0.1:$PORT/api/state"; then ok=1; break; fi
  sleep 1
done

IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
[ -n "$IP" ] || IP="<this-board's-ip>"
URL="http://$IP"; [ "$PORT" = "80" ] || URL="$URL:$PORT"

echo
if [ "$ok" -eq 1 ]; then
  say "HomeLED is running."
else
  warn "The service didn't answer yet. Check the log: journalctl -u homeled -n 50"
fi
cat <<EOF

  Open:       $URL/   (Family Hub, phone or laptop)
  Logs:       journalctl -u homeled -f
  Change port: run this installer again with --port N
  Update:     run this installer again
  Uninstall:  curl -fsSL https://raw.githubusercontent.com/hardynetworks/HomeLED/main/install.sh | sudo bash -s -- --uninstall

EOF
