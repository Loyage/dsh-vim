#!/usr/bin/env bash
# Quick smoke test to verify the test environment is set up correctly
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
DSH_VIM_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║              Smoke Test - Quick Verification                ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

ERRORS=0

# Check Node.js
echo "▸ Checking Node.js..."
if command -v node &>/dev/null; then
  echo "  ✓ Node.js $(node -v)"
else
  echo "  ✗ Node.js not found"
  ERRORS=$((ERRORS + 1))
fi

# Check pnpm
echo "▸ Checking pnpm..."
if command -v pnpm &>/dev/null; then
  echo "  ✓ pnpm $(pnpm -v)"
else
  echo "  ✗ pnpm not found"
  ERRORS=$((ERRORS + 1))
fi

# Check dsh
echo "▸ Checking dsh..."
if command -v dsh &>/dev/null; then
  echo "  ✓ dsh found: $(which dsh)"
else
  echo "  ⚠ dsh not found (will be installed by setup.sh)"
fi

# Check plugin source
echo "▸ Checking plugin source..."
if [ -f "$DSH_VIM_DIR/package.json" ]; then
  echo "  ✓ package.json found"
else
  echo "  ✗ package.json not found"
  ERRORS=$((ERRORS + 1))
fi

if [ -f "$DSH_VIM_DIR/src/index.ts" ]; then
  echo "  ✓ src/index.ts found"
else
  echo "  ✗ src/index.ts not found"
  ERRORS=$((ERRORS + 1))
fi

if [ -f "$DSH_VIM_DIR/src/core/engine.ts" ]; then
  echo "  ✓ src/core/engine.ts found"
else
  echo "  ✗ src/core/engine.ts not found"
  ERRORS=$((ERRORS + 1))
fi

# Check profile
echo "▸ Checking profile..."
PROFILE_DIR="$HOME/.dsh/profiles/web"
if [ -d "$PROFILE_DIR" ]; then
  echo "  ✓ Profile directory exists"
  
  if [ -f "$PROFILE_DIR/package.json" ]; then
    echo "  ✓ package.json exists"
  else
    echo "  ⚠ package.json missing"
  fi
  
  if [ -f "$PROFILE_DIR/cordis.patch.yml" ]; then
    echo "  ✓ cordis.patch.yml exists"
  else
    echo "  ⚠ cordis.patch.yml missing"
  fi
else
  echo "  ⚠ Profile directory not found (will be created by setup.sh)"
fi

# Check tests
echo "▸ Checking tests..."
if [ -f "$DSH_VIM_DIR/tests/router.spec.tsx" ]; then
  echo "  ✓ Router tests found"
else
  echo "  ✗ Router tests not found"
  ERRORS=$((ERRORS + 1))
fi

if [ -f "$DSH_VIM_DIR/tests/keymap.spec.ts" ]; then
  echo "  ✓ Keymap tests found"
else
  echo "  ✗ Keymap tests not found"
  ERRORS=$((ERRORS + 1))
fi

echo ""
echo "════════════════════════════════════════════════════════════════"

if [ $ERRORS -gt 0 ]; then
  echo "✗ Smoke test failed with $ERRORS error(s)"
  echo ""
  echo "Please fix the issues above before running the full test suite."
  exit 1
else
  echo "✓ Smoke test passed"
  echo ""
  echo "You can now run:"
  echo "  ./setup.sh          # Set up the test environment"
  echo "  ./test.sh           # Run automated tests"
  echo "  ./start-dsh.sh      # Start the web GUI"
  exit 0
fi
