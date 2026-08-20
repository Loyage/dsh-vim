#!/usr/bin/env bash
# dsh-vim automated test runner
# Runs the plugin's test suite and integration checks
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
DSH_VIM_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
PROFILE_DIR="$HOME/.dsh/profiles/web"

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║              dsh-vim Automated Tests                        ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

PASSED=0
FAILED=0
TOTAL=0

# ── Helper functions ──────────────────────────────────────────────────────────

pass() {
  PASSED=$((PASSED + 1))
  TOTAL=$((TOTAL + 1))
  echo "  ✓ $1"
}

fail() {
  FAILED=$((FAILED + 1))
  TOTAL=$((TOTAL + 1))
  echo "  ✗ $1"
  if [ -n "${2:-}" ]; then
    echo "    $2"
  fi
}

# ── Test 1: Build verification ───────────────────────────────────────────────
echo "▸ Test 1: Build verification"
cd "$DSH_VIM_DIR"

if pnpm build 2>&1 | grep -q "error"; then
  fail "Build failed"
else
  if [ -d "lib" ] && [ -f "lib/index.js" ]; then
    pass "Plugin builds successfully"
  else
    fail "Build output missing (lib/ directory)"
  fi
fi

# ── Test 2: Core engine tests ────────────────────────────────────────────────
echo ""
echo "▸ Test 2: Core engine tests"
cd "$DSH_VIM_DIR"

if pnpm test 2>&1 | tail -20 | grep -q "Tests.*passed"; then
  pass "Core engine tests pass"
else
  fail "Core engine tests failed"
  echo "    Run 'pnpm test' in $DSH_VIM_DIR for details"
fi

# ── Test 3: Type checking ────────────────────────────────────────────────────
echo ""
echo "▸ Test 3: Type checking"
cd "$DSH_VIM_DIR"

if pnpm typecheck 2>&1 | grep -q "error"; then
  fail "Type check failed"
else
  pass "Type check passes"
fi

# ── Test 4: Adapter type checking ────────────────────────────────────────────
echo ""
echo "▸ Test 4: Adapter type checking"
cd "$DSH_VIM_DIR"

if pnpm typecheck:adapter 2>&1 | grep -q "error"; then
  fail "Adapter type check failed"
else
  pass "Adapter type check passes"
fi

# ── Test 5: Profile installation ─────────────────────────────────────────────
echo ""
echo "▸ Test 5: Profile installation check"

if [ ! -d "$PROFILE_DIR" ]; then
  pass "Profile directory not found (will be created by setup.sh)"
else
  if [ -f "$PROFILE_DIR/package.json" ]; then
    if grep -q "dsh-vim" "$PROFILE_DIR/package.json"; then
      pass "dsh-vim installed in profile"
    else
      fail "dsh-vim not found in profile package.json"
    fi
  else
    fail "Profile package.json not found"
  fi
fi

# ── Test 6: Cordis patch ─────────────────────────────────────────────────────
echo ""
echo "▸ Test 6: Cordis patch verification"

PATCH_FILE="$PROFILE_DIR/cordis.patch.yml"
if [ ! -f "$PATCH_FILE" ]; then
  pass "cordis.patch.yml not found (will be created by setup.sh)"
else
  if grep -q "ui-vim" "$PATCH_FILE"; then
    pass "Cordis patch contains vim entry"
  else
    fail "Cordis patch missing vim entry"
  fi
fi

# ── Test 7: Settings file ────────────────────────────────────────────────────
echo ""
echo "▸ Test 7: Settings file verification"

SETTINGS_FILE="$PROFILE_DIR/settings.yaml"
if [ ! -f "$SETTINGS_FILE" ]; then
  pass "settings.yaml not found (will be created by setup.sh)"
else
  if grep -q "ui-vim" "$SETTINGS_FILE"; then
    pass "Settings file contains ui-vim section"
  else
    fail "Settings file missing ui-vim section"
  fi
fi

# ── Test 8: Plugin exports ───────────────────────────────────────────────────
echo ""
echo "▸ Test 8: Plugin exports check"

if [ -f "$DSH_VIM_DIR/lib/index.js" ]; then
  # Check for key exports
  if grep -q "VimEngine" "$DSH_VIM_DIR/lib/index.js"; then
    pass "VimEngine export found"
  else
    fail "VimEngine export missing"
  fi
  
  if grep -q "DEFAULT_KEYMAP" "$DSH_VIM_DIR/lib/index.js"; then
    pass "DEFAULT_KEYMAP export found"
  else
    fail "DEFAULT_KEYMAP export missing"
  fi
  
  if grep -q "VimKeyboard" "$DSH_VIM_DIR/lib/index.js"; then
    pass "VimKeyboard export found"
  else
    fail "VimKeyboard export missing"
  fi
else
  fail "Build output lib/index.js not found"
fi

# ── Test 9: Client entry exists ──────────────────────────────────────────────
echo ""
echo "▸ Test 9: Client entry check"

if [ -f "$DSH_VIM_DIR/src/adapter-deepseek-harness/client/index.ts" ]; then
  pass "Client entry point exists"
else
  fail "Client entry point missing"
fi

# ── Test 10: CSS modules exist ───────────────────────────────────────────────
echo ""
echo "▸ Test 10: CSS modules check"

if [ -f "$DSH_VIM_DIR/src/adapter-deepseek-harness/client/indicator.module.css" ]; then
  pass "Indicator CSS module exists"
else
  fail "Indicator CSS module missing"
fi

if [ -f "$DSH_VIM_DIR/src/adapter-deepseek-harness/client/keymap-section.module.css" ]; then
  pass "Keymap section CSS module exists"
else
  fail "Keymap section CSS module missing"
fi

# ── Summary ──────────────────────────────────────────────────────────────────
echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║                      Test Summary                           ║"
echo "╠══════════════════════════════════════════════════════════════╣"
echo "║  Total:  $TOTAL tests                                        ║"
echo "║  Passed: $PASSED tests                                       ║"
echo "║  Failed: $FAILED tests                                       ║"
echo "╚══════════════════════════════════════════════════════════════╝"

if [ $FAILED -gt 0 ]; then
  echo ""
  echo "Some tests failed. Please check the output above."
  exit 1
else
  echo ""
  echo "All tests passed! ✓"
  exit 0
fi
