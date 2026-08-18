# dsh-vim development commands
#
# Quick reference:
#   just build          – build the plugin (lib/)
#   just test           – run vitest
#   just typecheck      – tsc --noEmit (core + tests)
#   just check          – typecheck + test (pre-flight)
#   just dev            – watch build + dsh server (auto-restart)
#   just reload         – one-shot: rebuild + restart dsh web server
#   just clean          – remove lib/ build output

DSH_DIR := justfile_directory() / "../deepseek-harness"
PROFILE := "web"

# ── Build ────────────────────────────────────────────────────────────────────

# Build the plugin into lib/
build:
    pnpm tsdown

# Watch-rebuild on source changes (foreground)
watch:
    pnpm tsdown --watch

# Remove build output
clean:
    rm -rf lib/

# ── Quality ──────────────────────────────────────────────────────────────────

# Run vitest
test:
    pnpm test

# Typecheck core + tests
typecheck:
    pnpm typecheck

# Typecheck adapter (requires deepseek-harness deps)
typecheck-adapter:
    pnpm typecheck:adapter

# Pre-flight: typecheck + test
check: typecheck test

# ── Dev / Reload ─────────────────────────────────────────────────────────────

# Full dev mode: watch-rebuild + dsh server with auto-restart on host changes
dev:
    ./scripts/dev.sh

# One-shot: rebuild plugin then start dsh web server (foreground)
# Good for quick manual test after editing.
reload: build
    echo "▸ starting dsh --profile {{PROFILE}} …"
    cd {{DSH_DIR}} && exec node --expose-internals --import tsx/esm apps/cli/src/bin.ts --profile {{PROFILE}}

# Same as reload but runs the server in the background (detached).
# Prints the PID so you can `kill` it later.
reload-bg: build
    #!/usr/bin/env bash
    set -euo pipefail
    # kill previous background dsh if any
    if [ -f .dsh-server.pid ]; then
        old=$(cat .dsh-server.pid)
        if kill -0 "$old" 2>/dev/null; then
            echo "▸ stopping previous dsh server (pid $old) …"
            kill "$old" 2>/dev/null || true
            sleep 0.5
        fi
        rm -f .dsh-server.pid
    fi
    echo "▸ starting dsh --profile {{PROFILE}} (background) …"
    cd {{DSH_DIR}}
    nohup node --expose-internals --import tsx/esm apps/cli/src/bin.ts --profile {{PROFILE}} \
        > /tmp/dsh-vim-server.log 2>&1 &
    echo $! > {{justfile_directory()}}/.dsh-server.pid
    echo "▸ dsh server started (pid $!, log: /tmp/dsh-vim-server.log)"

# Stop the background dsh server started by reload-bg
stop:
    #!/usr/bin/env bash
    if [ -f .dsh-server.pid ]; then
        pid=$(cat .dsh-server.pid)
        if kill -0 "$pid" 2>/dev/null; then
            echo "▸ stopping dsh server (pid $pid) …"
            kill "$pid"
            rm -f .dsh-server.pid
        else
            echo "▸ server already stopped"
            rm -f .dsh-server.pid
        fi
    else
        echo "▸ no .dsh-server.pid found"
    fi

# ── Profile ──────────────────────────────────────────────────────────────────

# Reinstall plugin link into the dsh profile (usually not needed, link: is live)
install: build
    cd ~/.dsh/profiles/{{PROFILE}} && pnpm install

# Show profile info
profile-info:
    @echo "Profile: ~/.dsh/profiles/{{PROFILE}}"
    @cat ~/.dsh/profiles/{{PROFILE}}/package.json
