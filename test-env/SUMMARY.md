# dsh-vim Test Environment - Summary

## What Was Created

A complete test environment for simulating new users installing the dsh-vim
plugin on an existing DeepSeek Harness installation.

## Files Created

### Scripts

| File | Purpose |
|------|---------|
| `setup.sh` | One-time setup: installs dsh CLI, creates web profile, links dsh-vim |
| `test.sh` | Automated test runner: builds plugin and runs vitest |
| `start-dsh.sh` | Starts the dsh web server with the plugin loaded |
| `cleanup.sh` | Removes the test environment |
| `smoke-test.sh` | Quick verification that the environment is ready |
| `run-integration-tests.sh` | Runs the integration test suite |

### Documentation

| File | Purpose |
|------|---------|
| `README.md` | Quick start guide and overview |
| `TESTING.md` | Detailed testing guide with manual test checklist |
| `SUMMARY.md` | This file - summary of what was created |

### Test Files

| File | Purpose |
|------|---------|
| `integration-test.ts` | Integration tests for the plugin in a simulated dsh environment |
| `mock-profile/` | Pre-configured dsh web profile for testing |
| `mock-profile/package.json` | Profile dependencies (links to dsh-vim) |
| `mock-profile/cordis.patch.yml` | Cordis plugin registration |
| `mock-profile/settings.yaml` | Default vim settings |

## How to Use

### Quick Start (3 commands)

```bash
cd /Users/loyage/dev/dsh-vim/test-env
./setup.sh      # Set up the environment
./test.sh       # Run automated tests
./start-dsh.sh  # Start the web GUI
```

### Manual Testing

1. Start the web GUI:
   ```bash
   ./start-dsh.sh
   ```

2. Open http://localhost:3000 in your browser

3. Test vim keybindings:
   - `j`/`k` - Navigate messages
   - `gg`/`G` - First/last message
   - `i` - Enter insert mode
   - `Esc` - Return to normal mode
   - `:` - Enter command mode
   - `g ?` - Open keybindings settings
   - `yy` - Copy current row
   - `Ctrl+h`/`Ctrl+l` - Switch panels

### Automated Testing

Run all tests:
```bash
./test.sh
```

Run specific test suites:
```bash
# Core engine tests
cd .. && pnpm test

# Integration tests
./run-integration-tests.sh

# Quick verification
./smoke-test.sh
```

## Test Coverage

### Automated Tests (test.sh)

1. ✓ Build verification
2. ✓ Core engine tests (63 tests)
3. ✓ Type checking (core)
4. ✓ Type checking (adapter)
5. ✓ Profile installation check
6. ✓ Cordis patch verification
7. ✓ Settings file verification
8. ✓ Plugin exports check
9. ✓ Client entry check
10. ✓ CSS modules check

### Integration Tests (integration-test.ts)

- Plugin initialization
- Keybinding navigation (j/k, gg/G, count prefix)
- Mode switching (normal/insert/command)
- Copy operations (yy, code blocks)
- Tool row disclosure (h/l)
- Command execution (:vim on/off, :side, :theme, :help)
- Keybinding customization (bind/unbind/rebind/reset)
- Settings persistence
- Panel navigation (Ctrl+h/l)
- Scroll operations (Ctrl+d/u)
- Message feedback

### Manual Tests (TESTING.md)

Complete checklist for manual testing in the browser, covering:
- Basic navigation
- Mode switching
- Copy operations
- Tool rows
- Command mode
- Panel navigation
- Keybindings settings
- Scroll operations
- Settings persistence

## Architecture

```
test-env/
├── setup.sh          # Environment setup
├── test.sh           # Automated test runner
├── start-dsh.sh      # Start web GUI
├── cleanup.sh        # Remove test environment
├── smoke-test.sh     # Quick verification
├── run-integration-tests.sh  # Integration tests
├── integration-test.ts       # Test suite
├── mock-profile/             # Test profile
│   ├── package.json
│   ├── cordis.patch.yml
│   └── settings.yaml
├── README.md         # Quick start guide
├── TESTING.md        # Detailed testing guide
└── SUMMARY.md        # This file
```

## Environment Requirements

- Node.js ≥ 20
- pnpm (will be installed if missing)
- dsh CLI (will be installed by setup.sh)

## Troubleshooting

See `TESTING.md` for detailed troubleshooting guide.

Common issues:
- "Profile not found" → Run `./setup.sh`
- "Keys not working" → Hard-refresh browser (Cmd+Shift+R)
- "Plugin not loading" → Check cordis.patch.yml has vim entry

## Next Steps

1. Run `./setup.sh` to set up the environment
2. Run `./test.sh` to verify everything works
3. Run `./start-dsh.sh` to test in the browser
4. Follow the checklist in `TESTING.md` for manual testing
