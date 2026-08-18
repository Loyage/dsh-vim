#!/usr/bin/env bash
# Development script: rebuild dsh-vim on source changes and auto-restart the
# dsh web server when the host-side adapter code changes.
#
# Client-side changes (src/adapter-deepseek-harness/client/) are picked up by
# the HMR stat-poller automatically — no restart needed.
#
# Usage: ./scripts/dev.sh
#   or:  pnpm dev:all   (from dsh-vim/)
set -euo pipefail

DSH_DIR="$(cd "$(dirname "$0")/../../deepseek-harness" && pwd)"
VIM_DIR="$(cd "$(dirname "$0")/.." && pwd)"

cd "$VIM_DIR"

# ── initial build ────────────────────────────────────────────────────────────
echo "▸ building dsh-vim …"
pnpm tsdown 2>&1 | tail -1

# ── tsdown watch (background, own process group) ────────────────────────────
setsid pnpm tsdown --watch </dev/null >/dev/null 2>&1 &
TSDOWN_PID=$!

cleanup() {
  kill "$TSDOWN_PID" 2>/dev/null || true
  wait "$TSDOWN_PID" 2>/dev/null || true
}
trap cleanup EXIT

# ── dsh server loop ─────────────────────────────────────────────────────────
# The server runs in its own session (setsid) so SIGTERM from the file monitor
# only kills the server, not the main script.  When the server exits, the loop
# restarts it.  Ctrl-C sends SIGINT to the main script → trap cleans up.
cd "$DSH_DIR"

while true; do
  echo "▸ starting dsh --profile web …"
  setsid node --expose-internals --import tsx/esm apps/cli/src/bin.ts --profile web </dev/null &
  SERVER_PID=$!

  # Monitor dsh-vim source for adapter-side changes (host/invariant/schema).
  # When a change is detected, kill the server → loop restarts it.
  # Client-side changes are handled by HMR and don't need a restart.
  (
    while sleep 1; do
      find "$VIM_DIR/src" \
        -path "$VIM_DIR/src/adapter-deepseek-harness/client" -prune -o \
        -name '*.ts' -newer /proc/$SERVER_PID/cmdline -print -quit 2>/dev/null \
      | grep -q . && kill "$SERVER_PID" 2>/dev/null && break
    done
  ) &
  MONITOR_PID=$!

  # Wait for either the server or the monitor to exit.
  wait -n "$SERVER_PID" "$MONITOR_PID" 2>/dev/null || true
  kill "$MONITOR_PID" 2>/dev/null || true
  wait "$MONITOR_PID" 2>/dev/null || true

  echo "▸ restarting in 1 s …"
  sleep 1
done
