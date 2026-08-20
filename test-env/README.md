# dsh-vim Test Environment

This directory contains scripts and configuration to test the dsh-vim plugin
in a simulated new-user installation scenario.

## Quick Start

```bash
# 1. Set up the test environment (installs dsh + plugin)
./setup.sh

# 2. Run the automated tests
./test.sh

# 3. Or manually test in the browser
./start-dsh.sh
# Open http://localhost:3000 in your browser
# Press g ? to open keybindings settings
# Press j/k to navigate messages
```

## What's Included

- `setup.sh` - One-time setup: installs dsh CLI, creates a web profile, links dsh-vim
- `test.sh` - Automated test runner: builds the plugin and runs vitest
- `start-dsh.sh` - Starts the dsh web server with the plugin loaded
- `cleanup.sh` - Removes the test environment
- `mock-profile/` - Pre-configured dsh web profile for testing

## Test Scenarios

### Automated Tests (test.sh)

1. **Core Engine Tests** - Verifies vim keybindings work correctly
2. **Adapter Integration Tests** - Verifies the plugin integrates with dsh
3. **Build Verification** - Ensures the plugin builds successfully

### Manual Tests (start-dsh.sh)

1. **Installation Test** - Plugin loads without errors
2. **Keybinding Test** - All default keys work (j/k, gg/G, etc.)
3. **Mode Indicator** - Visual indicator shows current mode
4. **Settings Persistence** - Custom keybindings survive reload
5. **Panel Navigation** - Ctrl+h/l moves between panels

## Architecture

```
test-env/
├── setup.sh          # Install dsh + plugin
├── test.sh           # Run automated tests
├── start-dsh.sh      # Start web server
├── cleanup.sh        # Remove test env
└── mock-profile/     # Pre-configured dsh profile
    ├── package.json
    ├── cordis.patch.yml
    └── settings.yaml
```

The test environment simulates a fresh user who:
1. Has `@deepseek-ai/dsh` installed globally
2. Creates a new web profile
3. Installs dsh-vim via `dsh plugin --profile web add`
4. Starts the web GUI and tests the vim keybindings

## Troubleshooting

- **"profile not found"**: Run `dsh web` once to initialize `~/.dsh/profiles/web`
- **"plugin not loaded"**: Check `cordis.patch.yml` has the vim entry
- **"keys not working"**: Hard-refresh browser (Cmd+Shift+R)
