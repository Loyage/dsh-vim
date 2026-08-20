#!/usr/bin/env bash
# Cleanup the dsh-vim test environment
set -euo pipefail

PROFILE_DIR="$HOME/.dsh/profiles/web"

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║              Cleaning up test environment                   ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

# Stop any running dsh servers
echo "▸ Stopping any running dsh servers..."
if [ -f ".dsh-server.pid" ]; then
  PID=$(cat .dsh-server.pid)
  if kill -0 "$PID" 2>/dev/null; then
    echo "  Stopping server (PID: $PID)..."
    kill "$PID" 2>/dev/null || true
  fi
  rm -f .dsh-server.pid
fi

# Kill any dsh processes
pkill -f "dsh.*--profile" 2>/dev/null || true

# Remove profile directory
echo ""
echo "▸ Removing profile directory..."
if [ -d "$PROFILE_DIR" ]; then
  read -p "  Remove $PROFILE_DIR? (y/N) " -n 1 -r
  echo
  if [[ $REPLY =~ ^[Yy]$ ]]; then
    rm -rf "$PROFILE_DIR"
    echo "  ✓ Profile directory removed"
  else
    echo "  Skipped"
  fi
else
  echo "  ✓ Profile directory not found (already clean)"
fi

# Remove build artifacts
echo ""
echo "▸ Removing build artifacts..."
DSH_VIM_DIR="$(cd "$(dirname "$0")/.." && pwd)"
if [ -d "$DSH_VIM_DIR/lib" ]; then
  rm -rf "$DSH_VIM_DIR/lib"
  echo "  ✓ Build output removed"
fi

echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║                    Cleanup Complete                          ║"
echo "╚══════════════════════════════════════════════════════════════╝"
