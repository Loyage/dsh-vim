#!/usr/bin/env bash
# Run integration tests for dsh-vim
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
DSH_VIM_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║              Running Integration Tests                      ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

# Create a temporary vitest config for integration tests
cat > "$DSH_VIM_DIR/vitest.integration.config.ts" << 'EOF'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['test-env/**/*.spec.ts'],
  },
})
EOF

# Run the integration tests
cd "$DSH_VIM_DIR"
npx vitest run --config vitest.integration.config.ts

# Clean up
rm -f "$DSH_VIM_DIR/vitest.integration.config.ts"
