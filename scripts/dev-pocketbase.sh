#!/usr/bin/env bash
# Runs a local PocketBase with Someday's migrations and hooks.
#
#   npm run pb               # serve on http://127.0.0.1:8190
#   PB_PORT=8191 npm run pb  # another port
#   PB_DATA=.pb/test npm run pb
#
# The binary is downloaded once into .pb/ (gitignored).
set -euo pipefail

PB_VERSION="${PB_VERSION:-0.40.6}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN_DIR="$ROOT/.pb/bin/$PB_VERSION"
BIN="$BIN_DIR/pocketbase"
DATA="${PB_DATA:-$ROOT/.pb/data}"
PORT="${PB_PORT:-8190}"

if [[ ! -x "$BIN" ]]; then
  case "$(uname -s)" in
    Linux) os=linux ;;
    Darwin) os=darwin ;;
    *) echo "Unsupported OS: $(uname -s)" >&2; exit 1 ;;
  esac
  case "$(uname -m)" in
    x86_64 | amd64) arch=amd64 ;;
    arm64 | aarch64) arch=arm64 ;;
    *) echo "Unsupported arch: $(uname -m)" >&2; exit 1 ;;
  esac
  mkdir -p "$BIN_DIR"
  zip="$BIN_DIR/pb.zip"
  echo "Downloading PocketBase $PB_VERSION ($os/$arch)…"
  curl -fsSL -o "$zip" \
    "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_${os}_${arch}.zip"
  unzip -q -o "$zip" pocketbase -d "$BIN_DIR"
  rm -f "$zip"
  chmod +x "$BIN"
fi

if [[ "${1:-}" == "--bin" ]]; then
  echo "$BIN"
  exit 0
fi

mkdir -p "$DATA"
exec "$BIN" serve \
  --http "127.0.0.1:$PORT" \
  --dir "$DATA" \
  --migrationsDir "${PB_MIGRATIONS:-$ROOT/pocketbase/pb_migrations}" \
  --hooksDir "${PB_HOOKS:-$ROOT/pocketbase/pb_hooks}" \
  "${@}"
