#!/usr/bin/env bash
# Kept for older instructions: runs the main installer at the repo root, which
# downloads the app from GitHub. Options are the same, e.g. --port 8080.
exec "$(cd "$(dirname "$0")/.." && pwd)/install.sh" "$@"
