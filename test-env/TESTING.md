# dsh-vim Testing Guide

This document explains how to test the dsh-vim plugin in various scenarios.

## Test Environment Overview

The test environment simulates a new user installing dsh-vim on an existing
DeepSeek Harness installation. It includes:

1. **Automated Tests** - Unit and integration tests that run without a browser
2. **Manual Tests** - Interactive tests in the web GUI
3. **Integration Tests** - Tests that verify plugin integration with dsh

## Quick Start

```bash
# 1. Set up the test environment
./setup.sh

# 2. Run all tests
./test.sh

# 3. Run integration tests
./run-integration-tests.sh

# 4. Start the web GUI for manual testing
./start-dsh.sh
```

## Test Categories

### 1. Core Engine Tests

Located in `tests/` directory. These test the framework-agnostic vim engine.

```bash
pnpm test
```

**What's tested:**
- Keymap definitions and merging
- Cursor navigation (j/k, gg/G)
- Mode switching (normal/insert/command)
- Copy operations (yy)
- Tool row disclosure (h/l)
- Command execution (:side, :theme, :vim on/off)
- Settings persistence
- Panel navigation (Ctrl+h/l)
- Scroll operations (Ctrl+d/u)
- Message feedback

### 2. Integration Tests

Located in `test-env/integration-test.ts`. These test the plugin in a
simulated dsh environment.

```bash
./run-integration-tests.sh
```

**What's tested:**
- Plugin initialization
- DOM structure matching (data-* attributes)
- Service integration (layout, theme, settings)
- Keybinding customization
- Settings persistence
- Panel navigation
- Command history

### 3. Manual Tests

Start the web GUI and test interactively:

```bash
./start-dsh.sh
# Open http://localhost:3000
```

**Test Checklist:**

#### Basic Navigation
- [ ] Press `j` to move cursor down
- [ ] Press `k` to move cursor up
- [ ] Press `gg` to go to first message
- [ ] Press `G` to go to last message
- [ ] Press `2j` to move down 2 rows
- [ ] Press `3k` to move up 3 rows

#### Mode Switching
- [ ] Press `i` to enter insert mode
- [ ] Press `Esc` to return to normal mode
- [ ] Press `:` to enter command mode
- [ ] Press `Esc` to cancel command mode
- [ ] Type in textarea (should be in insert mode)
- [ ] Press `Esc` to exit textarea

#### Copy Operations
- [ ] Press `yy` to copy current row
- [ ] Verify "Copied to clipboard" message appears
- [ ] Paste into another application to verify content

#### Tool Rows
- [ ] Navigate to a tool row (collapsible)
- [ ] Press `l` to expand tool row
- [ ] Press `h` to collapse tool row

#### Command Mode
- [ ] Type `:help` and press Enter
- [ ] Type `:side` and press Enter (toggles sidebar)
- [ ] Type `:details` and press Enter (toggles details)
- [ ] Type `:theme dark` and press Enter
- [ ] Type `:vim off` and press Enter
- [ ] Type `:vim on` and press Enter
- [ ] Press `ArrowUp` to recall previous command

#### Panel Navigation
- [ ] Press `Ctrl+h` to focus sessions panel
- [ ] Press `j/k` to navigate session list
- [ ] Press `Enter` to open selected session
- [ ] Press `Ctrl+l` to focus details panel
- [ ] Press `Escape` to return to conversation

#### Keybindings Settings
- [ ] Press `g ?` to open keybindings settings
- [ ] View all current bindings
- [ ] Rebind an action (e.g., change `j` to `x`)
- [ ] Remove a binding
- [ ] Reset to defaults
- [ ] Press `Esc` to close settings

#### Scroll Operations
- [ ] Press `Ctrl+d` to scroll half page down
- [ ] Press `Ctrl+u` to scroll half page up
- [ ] Press `zz` to center cursor
- [ ] Press `zt` to scroll cursor to top
- [ ] Press `zb` to scroll cursor to bottom

#### Settings Persistence
- [ ] Change a keybinding
- [ ] Refresh the page (Cmd+Shift+R)
- [ ] Verify keybinding change persisted
- [ ] Change theme
- [ ] Refresh the page
- [ ] Verify theme change persisted

## Troubleshooting

### Plugin not loading

1. Check if dsh-vim is in the profile's package.json:
   ```bash
   cat ~/.dsh/profiles/web/package.json | grep dsh-vim
   ```

2. Check if cordis.patch.yml has the vim entry:
   ```bash
   cat ~/.dsh/profiles/web/cordis.patch.yml | grep ui-vim
   ```

3. Rebuild the plugin:
   ```bash
   cd /path/to/dsh-vim
   pnpm build
   ```

4. Restart dsh server

### Keys not responding

1. Hard-refresh the browser (Cmd+Shift+R)
2. Check if vim mode is enabled:
   - Press `:` then type `vim on` and press Enter
3. Check browser console for errors

### Settings not persisting

1. Check if settings.yaml exists:
   ```bash
   cat ~/.dsh/profiles/web/settings.yaml
   ```

2. Check file permissions:
   ```bash
   ls -la ~/.dsh/profiles/web/settings.yaml
   ```

### Two mode indicators showing

This is a double-mount issue. Check for leftover manual entries:

```bash
cat ~/.dsh/profiles/web/cordis.patch.yml
```

Remove any duplicate `- insert` lines for dsh-vim.

## Advanced Testing

### Testing with different dsh versions

1. Install a specific dsh version:
   ```bash
   npm install -g @deepseek-ai/dsh@0.1.0-rc.7
   ```

2. Update the plugin's peer dependencies if needed

3. Run the test suite

### Testing plugin updates

1. Make changes to the plugin source
2. Rebuild: `pnpm build`
3. The linked dependency should auto-update
4. Hard-refresh browser to see changes

### Performance testing

1. Open browser DevTools
2. Go to Performance tab
3. Record while navigating with vim keys
4. Check for layout thrashing or long tasks

## CI/CD Integration

The test scripts can be integrated into CI pipelines:

```yaml
# Example GitHub Actions workflow
- name: Test dsh-vim
  run: |
    cd test-env
    ./setup.sh
    ./test.sh
    ./run-integration-tests.sh
```

## File Structure

```
test-env/
├── README.md                    # This file
├── TESTING.md                   # Detailed testing guide
├── setup.sh                     # Environment setup
├── test.sh                      # Automated test runner
├── start-dsh.sh                 # Start web GUI
├── cleanup.sh                   # Remove test environment
├── run-integration-tests.sh     # Run integration tests
├── integration-test.ts          # Integration test suite
└── mock-profile/                # Pre-configured test profile
    ├── package.json
    ├── cordis.patch.yml
    └── settings.yaml
```
