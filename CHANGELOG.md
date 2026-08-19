# Changelog

All notable changes are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/); versions follow SemVer.

## [0.1.0] - 2026-08-19

### Added

- First npm release preparation:
  - package renamed to `dsh-vim` (npm rejects uppercase scopes);
    `cordis.patch.yml` now ships in the tarball; the `./invariant` export is
    actually built; `prepare` / `prepublishOnly` lifecycle scripts added.
  - manifest normalization: full `@deepseek-ai/*` peer dependency set,
    `dsh.client.inject` uses package names, `engines` + `keywords`.
  - quality: `pnpm typecheck:adapter` in CI, publish-consistency guard specs
    (`tests/publish-guard.spec.ts`), README FAQ / limitations / platform docs.
  - README demo: recorded demo video (`docs/demo.mp4`) and keybindings
    settings page screenshot (`docs/plugin_setup.png`); the 5.3 MB video stays
    out of the npm tarball.

### Initial feature set (extracted from DeepSeek Harness `packages/client/ui-vim`, commit `528d5204`)

- Vim-style modal keyboard navigation over the web GUI conversation list:
  cursor movement, fold/unfold, half-page scroll, copy row, panel focus.
- Keybindings settings page (`g ?`): rebind, remove, reset; persists to the
  durable `ui-vim.keymap` settings section.
- Command mode (`:side`, `:details`, `:theme <name>`, `:vim on|off`, `:help`).
- Mode indicator pill in the shell overlay slot.
- Framework-agnostic core (`src/core`) plus a source-shipped DeepSeek Harness
  adapter, unit-tested against a minimal DOM tree.
