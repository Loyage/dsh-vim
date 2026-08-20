#!/usr/bin/env bash
# Start DeepSeek Harness web server with dsh-vim plugin loaded
# Usage: ./start-dsh.sh [--dev]
set -euo pipefail

# Ensure npm global bin is in PATH (zsh adds this via .config/zsh/00-init.zsh,
# but this script may run under bash which doesn't source zsh configs)
export PATH="$HOME/.npm/bin:$PATH"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
DSH_VIM_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
PROFILE_DIR="$HOME/.dsh/profiles/web"

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║              Starting dsh with dsh-vim plugin                ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

# Check if profile exists
if [ ! -d "$PROFILE_DIR" ]; then
  echo "✗ Profile not found at $PROFILE_DIR"
  echo "  Run ./setup.sh first"
  exit 1
fi

# Check if dsh is installed
if ! command -v dsh &>/dev/null; then
  echo "✗ dsh CLI not found"
  echo "  Run ./setup.sh to install"
  exit 1
fi

# dsh requires --expose-internals for its HMR service.
# Use `node --expose-internals <dsh-bin>` instead of bare `dsh`.
DSH_BIN="$(command -v dsh)"
DSH_CMD=(node --expose-internals "$DSH_BIN")

# Build the plugin
echo "▸ Building dsh-vim plugin..."
cd "$DSH_VIM_DIR"
pnpm build
echo "  ✓ Plugin built"
echo ""

# Check for --dev flag
if [ "${1:-}" = "--dev" ]; then
  echo "▸ Starting in development mode (with watch)..."
  echo "  Press Ctrl+C to stop"
  echo ""
  
  # Start tsdown watch in background
  setsid pnpm tsdown --watch </dev/null >/dev/null 2>&1 &
  WATCH_PID=$!
  
  # Cleanup on exit
  cleanup() {
    echo ""
    echo "▸ Stopping..."
    kill "$WATCH_PID" 2>/dev/null || true
    wait "$WATCH_PID" 2>/dev/null || true
  }
  trap cleanup EXIT INT TERM
  
  # Start dsh server
  echo "▸ Starting dsh web server..."
  echo "  Open http://localhost:3000 in your browser"
  echo "  Press g ? to open keybindings settings"
  echo "  Press Ctrl+C to stop"
  echo ""
  
  cd "$PROFILE_DIR"
  "${DSH_CMD[@]}" --profile web
else
  echo "▸ Starting dsh web server..."
  echo "  Open http://localhost:3000 in your browser"
  echo "  Press g ? to open keybindings settings"
  echo "  Press Ctrl+C to stop"
  echo ""
  
  cd "$PROFILE_DIR"
  "${DSH_CMD[@]}" --profile web
fi
