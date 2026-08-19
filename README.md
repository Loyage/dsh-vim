# dsh-vim

Vim-style modal keyboard navigation for the DeepSeek Harness Web GUI.

- **Core** (`src/core`): framework-agnostic vim keyboard engine — keymap, router, modal state, cursor/scroll/composer actions.
- **Adapter** (`src/adapter-deepseek-harness`): thin DeepSeek Harness plugin shell that wires the core into Cordis services and the `shell.overlay` slot.

## Status

Extracted from `packages/client/ui-vim` in the DeepSeek Harness repository
(commit `528d5204`, package `@deepseek-ai/dsh-client-ui-vim`).

## Compatibility

Targets DeepSeek Harness **0.1.0-rc.7** (`@deepseek-ai/*` pinned to rc.7 in
`peerDependencies`). The vim engine reads the rendered web shell through stable
`data-*` attributes (`[data-chat-flow]`, `[data-shell-overlay]`, …); these are
**not** a public API — pin the plugin to your harness version and verify after
upgrading (see [`docs/adapter.md`](docs/adapter.md)).

## Default keymap

| Sequence | Action |
| --- | --- |
| `j` / `k` | Move cursor down / up |
| `g g` / `G` | First / last row |
| `h` / `l` | Fold / unfold tool row |
| `Ctrl+d` / `Ctrl+u` | Half-page down / up |
| `z z` / `z t` / `z b` | Scroll cursor center / top / bottom |
| `y y` | Copy current row |
| `Ctrl+1` / `Ctrl+2` | Toggle sidebar / details |
| `g s` / `g d` / `g c` | Toggle sidebar / details / goto conversation |
| `Ctrl+h` / `Ctrl+l` | Focus panel left / right (sessions · conversation · details; stops at edges). On the session list `j`/`k` pick a session, `Enter` opens it |
| `:` | Enter command mode |
| `Esc` | Back to normal mode (only Esc; `Ctrl+[` is intentionally unbound) |
| `g ?` | Open the keybindings settings page (list + customize every binding) |

Command mode (`:`):

| Command | Effect |
| --- | --- |
| `side` | Toggle sidebar |
| `details` | Toggle details |
| `theme <name>` | Apply theme |
| `vim on` / `vim off` | Enable / disable vim keys |
| `help` / `h` | Show key help |

## Keybindings settings page

Press `g ?` (normal mode) to open the settings panel on the **Vim keybindings**
page (also reachable via the sidebar gear → settings nav): it lists every
binding of the current mode with its action, lets you rebind an action by
pressing the new key sequence (multi-key combos like `g g` work; commit happens
after a short pause), remove a binding, or restore the built-in keymap in one
click. All changes persist to the durable `ui-vim.keymap` settings section, so
they survive reloads and can be edited by hand in `settings.yaml` (see
[`docs/adapter.md`](docs/adapter.md)). While the page is on screen only `g ?`
and `Esc` act; `Esc` also cancels a rebind capture.

## Install / usage

This package publishes a framework-agnostic core as `dsh-vim`. The DeepSeek Harness adapter is
shipped as source under `src/adapter-deepseek-harness`; see
[`docs/adapter.md`](docs/adapter.md) for how to load it in a DeepSeek Harness
installation.

### Installing into DeepSeek Harness

To enable vim-style keyboard navigation in your DeepSeek Harness Web GUI:

1. **Install the bundle into your profile:**

   ```bash
   dsh plugin --profile web add dsh-vim
   ```

   This adds `dsh-vim` as a dependency to your profile and registers
   it as a bundle layer. The `cordis.patch.yml` in the package inserts the
   host-side settings registration, the browser-side engine, and the
   invariant companion.

2. **Verify the layer is active:**

   ```bash
   dsh --profile web --dump-config | grep -A 5 ui-vim
   ```

3. **Boot the Web GUI:**

   ```bash
   dsh --profile web
   ```

   Press `g ?` in normal mode to open the keybindings settings page and
   customize bindings. Vim mode is enabled by default; toggle it with `:vim off` or
   `:vim on` in command mode.

### Configuration

Vim settings are stored in the `ui-vim` section of your `settings.yaml`:

```yaml
ui-vim:
  enabled: true
  indicator: true
  keymap:
    normal:
      x: copy-row
      j: ''  # removes the built-in j binding
```

See [`docs/adapter.md`](docs/adapter.md) for the full settings schema.

### From a local checkout

If you have a local clone of this repository:

```bash
dsh plugin --profile web add ./path/to/dsh-vim
```

This uses a pnpm `link:` dependency, so changes to the source are reflected
after rebuilding (`pnpm build`).

### From GitHub

```bash
dsh plugin --profile web add github:Loyage/dsh-vim
```

Note: git installs fetch sources, not built artifacts. The package includes
a `prepare` script that builds automatically after installation.

## Development

```bash
pnpm install
pnpm test
pnpm build
```

## License

[MIT](LICENSE). Contains code derived from the DeepSeek Harness project
(`packages/client/ui-vim`, MIT, Copyright (c) 2026 DeepSeek).

Repository: https://github.com/Loyage/dsh-vim
