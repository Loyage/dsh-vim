# @loyage/dsh-vim

Vim-style modal keyboard navigation for the DeepSeek Harness Web GUI.

- **Core** (`src/core`): framework-agnostic vim keyboard engine — keymap, router, modal state, cursor/scroll/composer actions.
- **Adapter** (`src/adapter-deepseek-harness`): thin DeepSeek Harness plugin shell that wires the core into Cordis services and the `shell.overlay` slot.

## Status

Extracted from `packages/client/ui-vim` in the DeepSeek Harness repository
(commit `528d5204`, package `@deepseek-ai/dsh-client-ui-vim`).

## Default keymap

| Sequence | Action |
| --- | --- |
| `j` / `k` | Move cursor down / up |
| `g g` / `G` | First / last row |
| `h` / `l` | Fold / unfold tool row |
| `Ctrl+d` / `Ctrl+u` | Half-page down / up |
| `z z` / `z t` / `z b` | Scroll cursor center / top / bottom |
| `i` / `a` / `I` / `A` / `o` | Focus composer (insert / append / start / end / newline) |
| `y y` | Copy current row |
| `Enter` | Activate current row |
| `Ctrl+1` / `Ctrl+2` | Toggle sidebar / details |
| `g s` / `g d` / `g c` | Toggle sidebar / details / goto conversation |
| `:` | Enter command mode |
| `Esc` / `Ctrl+[` | Back to normal mode |
| `g ?` | Open the keymap editor (list + customize every binding) |

Command mode (`:`):

| Command | Effect |
| --- | --- |
| `side` | Toggle sidebar |
| `details` | Toggle details |
| `theme <name>` | Apply theme |
| `vim on` / `vim off` | Enable / disable vim keys |
| `help` / `h` | Show key help |

## Keymap editor

Press `g ?` (normal mode) to open the keymap editor dialog: it lists every
binding of the current mode with its action, lets you rebind an action by
pressing the new key sequence (multi-key combos like `g g` work; commit happens
after a short pause), remove a binding, or restore the built-in keymap in one
click. All changes persist to the durable `ui-vim.keymap` settings section, so
they survive reloads and can be edited by hand in `settings.yaml` (see
[`docs/adapter.md`](docs/adapter.md)). While the dialog is open only `g ?` and
`Esc` act; `Esc` also cancels a rebind capture.

## Install / usage

This package publishes a framework-agnostic core as `@loyage/dsh-vim`. The DeepSeek Harness adapter is
shipped as source under `src/adapter-deepseek-harness`; see
[`docs/adapter.md`](docs/adapter.md) for how to load it in a DeepSeek Harness
installation.

## Development

```bash
pnpm install
pnpm test
pnpm build
```

## License

[MIT](LICENSE). Contains code derived from the DeepSeek Harness project
(`packages/client/ui-vim`, MIT, Copyright (c) 2026 DeepSeek).

Repository: https://github.com/loyage/dsh-vim
