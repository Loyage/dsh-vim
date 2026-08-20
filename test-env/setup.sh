#!/usr/bin/env bash
# dsh-vim test environment setup script
# Simulates a new user installing dsh-vim on a fresh DeepSeek Harness installation
set -euo pipefail

# Ensure npm global bin is in PATH (zsh adds this via .config/zsh/00-init.zsh,
# but this script may run under bash which doesn't source zsh configs)
export PATH="$HOME/.npm/bin:$PATH"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
DSH_VIM_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
TEST_DIR="$SCRIPT_DIR"
PROFILE_DIR="$HOME/.dsh/profiles/web"

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║          dsh-vim Test Environment Setup                     ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

# ── Step 1: Check prerequisites ──────────────────────────────────────────────
echo "▸ Checking prerequisites..."

if ! command -v node &>/dev/null; then
  echo "  ✗ Node.js not found. Please install Node.js ≥ 20"
  exit 1
fi

NODE_VERSION=$(node -v | sed 's/v//' | cut -d. -f1)
if [ "$NODE_VERSION" -lt 20 ]; then
  echo "  ✗ Node.js version $(node -v) is too old. Need ≥ 20"
  exit 1
fi
echo "  ✓ Node.js $(node -v)"

if ! command -v pnpm &>/dev/null; then
  echo "  ✗ pnpm not found. Installing..."
  npm install -g pnpm
fi
echo "  ✓ pnpm $(pnpm -v)"

# ── Step 2: Install dsh CLI globally ─────────────────────────────────────────
echo ""
echo "▸ Installing DeepSeek Harness CLI..."

if command -v dsh &>/dev/null; then
  echo "  ✓ dsh already installed: $(which dsh)"
else
  echo "  Installing @deepseek-ai/dsh globally..."
  # --min-release-age=0: bypass ~/.npmrc min-release-age=7 (rejects packages
  # published in the last 7 days), otherwise a freshly released rc would ETARGET.
  npm install -g --min-release-age=0 @deepseek-ai/dsh@0.1.0-rc.7
  echo "  ✓ dsh installed: $(which dsh)"
fi

# ── Step 3: Initialize dsh profile ──────────────────────────────────────────
echo ""
echo "▸ Initializing dsh web profile..."

if [ -d "$PROFILE_DIR" ]; then
  echo "  ✓ Profile already exists at $PROFILE_DIR"
else
  echo "  Creating profile directory..."
  mkdir -p "$PROFILE_DIR"
  
  # Initialize with required web profile bundles
  cat > "$PROFILE_DIR/package.json" << 'EOF'
{
  "name": "dsh-web-test",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "dependencies": {},
  "dsh": {
    "profile": {
      "bundles": [
        "@deepseek-ai/dsh-base",
        "@deepseek-ai/dsh-web-app"
      ]
    }
  }
}
EOF
  echo "  ✓ Profile initialized"
fi

# ── Step 4: Build dsh-vim plugin ─────────────────────────────────────────────
echo ""
echo "▸ Building dsh-vim plugin..."

cd "$DSH_VIM_DIR"
pnpm install --frozen-lockfile 2>/dev/null || pnpm install
pnpm build
echo "  ✓ Plugin built to lib/"

# ── Step 5: Install dsh-vim into profile ─────────────────────────────────────
echo ""
echo "▸ Installing dsh-vim into profile..."

cd "$PROFILE_DIR"

# Remove existing link if present
if grep -q "dsh-vim" package.json 2>/dev/null; then
  echo "  Removing existing dsh-vim link..."
  pnpm remove dsh-vim 2>/dev/null || true
fi

# Add dsh-vim as a local dependency
echo "  Linking dsh-vim from $DSH_VIM_DIR..."
pnpm add "$DSH_VIM_DIR"

# Ensure dsh-vim is in the profile bundles
if ! grep -q "dsh-vim" package.json; then
  echo "  ⚠ Please manually add dsh-vim to dsh.profile.bundles in package.json"
fi

echo "  ✓ Plugin linked to profile"

# ── Step 5b: Symlink into global dsh node_modules ───────────────────────────
# The cordis plugin loader resolves packages from the global dsh install dir,
# not the profile dir. Create a symlink so it can find dsh-vim.
DSH_GLOBAL_DIR="$(npm root -g 2>/dev/null || echo "$(npm prefix -g)/lib/node_modules")/@deepseek-ai/dsh/node_modules"
if [ -d "$DSH_GLOBAL_DIR" ]; then
  ln -sf "$PROFILE_DIR/node_modules/dsh-vim" "$DSH_GLOBAL_DIR/dsh-vim"
  echo "  ✓ dsh-vim symlinked into global dsh node_modules"
else
  echo "  ⚠ Global dsh node_modules not found at $DSH_GLOBAL_DIR"
  echo "  You may need to manually symlink dsh-vim"
fi

# ── Step 6: Apply cordis patch ───────────────────────────────────────────────
echo ""
echo "▸ Applying cordis patch..."

PATCH_FILE="$PROFILE_DIR/cordis.patch.yml"
if [ -f "$PATCH_FILE" ]; then
  # Check if vim entry already exists
  if grep -q "ui-vim" "$PATCH_FILE"; then
    echo "  ✓ Patch already applied"
  else
    echo "  ⚠ Patch file exists but missing vim entry"
    echo "  Adding vim entry..."
    cat >> "$PATCH_FILE" << 'EOF'

# dsh-vim: vim-style modal keyboard navigation
- insert:
    - id: ui-vim
      name: 'dsh-vim'
EOF
    echo "  ✓ Vim entry added"
  fi
else
  echo "  Creating cordis.patch.yml..."
  cat > "$PATCH_FILE" << 'EOF'
# dsh-vim bundle patch: vim-style modal keyboard navigation for DeepSeek Harness.
- insert:
    - id: ui-vim
      name: 'dsh-vim'
EOF
  echo "  ✓ Patch file created"
fi

# ── Step 7: Create settings.yaml ─────────────────────────────────────────────
echo ""
echo "▸ Creating settings.yaml..."

SETTINGS_FILE="$PROFILE_DIR/settings.yaml"
if [ ! -f "$SETTINGS_FILE" ]; then
  cat > "$SETTINGS_FILE" << 'EOF'
ui-vim:
  enabled: true
  indicator: true
  keymap: {}
EOF
  echo "  ✓ Settings file created"
else
  echo "  ✓ Settings file exists"
fi

# ── Step 8: Verify installation ──────────────────────────────────────────────
echo ""
echo "▸ Verifying installation..."

cd "$PROFILE_DIR"
echo "  Profile contents:"
ls -la | sed 's/^/    /'

echo ""
echo "  Checking for dsh-vim in dependencies:"
if grep -q "dsh-vim" package.json; then
  echo "    ✓ dsh-vim found in package.json"
else
  echo "    ✗ dsh-vim not found in package.json"
fi

echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║                    Setup Complete!                          ║"
echo "╠══════════════════════════════════════════════════════════════╣"
echo "║                                                            ║"
echo "║  Next steps:                                               ║"
echo "║                                                            ║"
echo "║  1. Run automated tests:                                   ║"
echo "║     ./test.sh                                              ║"
echo "║                                                            ║"
echo "║  2. Start the web GUI:                                     ║"
echo "║     ./start-dsh.sh                                         ║"
echo "║     Then open http://localhost:3000                        ║"
echo "║                                                            ║"
echo "║  3. Test vim keybindings:                                  ║"
echo "║     - Press j/k to navigate messages                       ║"
echo "║     - Press gg/G for first/last                            ║"
echo "║     - Press g ? to open keybindings settings               ║"
echo "║                                                            ║"
echo "╚══════════════════════════════════════════════════════════════╝"
