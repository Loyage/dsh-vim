# AGENTS.md

Vim-style modal keyboard navigation (`dsh-vim`): a framework-agnostic
engine under `src/core/`, plus a source-shipped DeepSeek Harness adapter under
`src/adapter-deepseek-harness/`. Extracted from DeepSeek Harness
`packages/client/ui-vim`; the settings namespace is deliberately `ui-vim` for
compatibility with the original package.

## Commands (pnpm only; pinned to pnpm@11.20.0)

- `pnpm test` — vitest run, jsdom env, `tests/**/*.spec.{ts,tsx}`
- `pnpm typecheck` — `tsc --noEmit`; only includes `src/core`, `src/index.ts`, `tests`
- `pnpm typecheck:adapter` — `tsc -p tsconfig.adapter.json`; also checks `src/adapter-deepseek-harness`
- `pnpm build` — tsdown ESM → `lib/` (gitignored); entry is only `src/index.ts`
- `pnpm watch` — tsdown in watch mode (rebuilds `lib/` on source changes)

CI runs typecheck → typecheck:adapter → build → test on Node 22/24 with
`pnpm install --frozen-lockfile`. Build runs before test so the
publish-consistency guard (`tests/publish-guard.spec.ts`) can assert against
the real `lib/` output.

## Local development with dsh

The plugin is linked into the web profile at `~/.dsh/profiles/web/` via
`pnpm add /path/to/dsh-vim`. The profile's `package.json` includes
`dsh-vim` in `dsh.profile.bundles` so the `cordis.patch.yml` is
loaded as a bundle layer on boot.

### Quick start

```bash
# Terminal 1: rebuild on source changes
pnpm watch

# Terminal 2: start the dsh web server
pnpm dev          # or: cd ../deepseek-harness && pnpm dsh --profile web
```

### All-in-one with auto-restart

```bash
pnpm dev:all      # builds, starts dsh, watches for adapter changes, auto-restarts
```

`scripts/dev.sh` runs `tsdown --watch` in the background and the dsh server
with `node --watch` for auto-restart. The file monitor watches
`src/adapter-deepseek-harness/` **excluding** `client/` — client-side changes
(indicator, keymap settings page) are picked up by the HMR stat-poller and trigger a
browser reload without a server restart.

### What needs a restart

| Change area | Restart needed? |
| --- | --- |
| `src/core/*` | Yes — the engine is imported by the adapter at boot |
| `src/adapter-deepseek-harness/index.ts` | Yes — host-side settings registration |
| `src/adapter-deepseek-harness/invariant.ts` | Yes — host-side companion |
| `src/adapter-deepseek-harness/schema.ts` | Yes — host-side schema |
| `src/adapter-deepseek-harness/client/*` | No — HMR reloads the browser |
| `cordis.patch.yml` | No — hot-reloaded by the profile watcher |

### Re-linking after structural changes

If you add/remove export entries or change the `dsh` manifest section in
`package.json`, re-link the package:

```bash
cd ~/.dsh/profiles/web
pnpm remove dsh-vim
pnpm add /home/loyage/dev/dsh/dsh-vim
# Manually ensure dsh-vim is in dsh.profile.bundles
```

## The adapter is source-only here

`src/adapter-deepseek-harness/` imports `@deepseek-ai/*` packages, pinned as
devDependencies so `pnpm typecheck:adapter` can check it in place. It stays
excluded from the core `tsconfig.json` `include`, is not re-exported from
`src/index.ts`, and is not built by tsdown (it compiles inside a DeepSeek
Harness checkout — see `docs/adapter.md`). The core must never import host
packages — hosts plug in via the `VimDeps` / `VimDom` interfaces in
`src/core/types.ts`.

The client entry registers the mode indicator into the frame-wide
`shell.overlay` slot and the keybindings editor as the `keybindings` page of
the settings panel (`settings.section`, opened by the `g ?` binding /
`keymap-editor` action — best-effort navigation through the shell's a11y
hooks). The section talks to the engine only through injected closures; all
editing logic lives in the core
(`src/core/keymap-edit.ts`, `src/core/recorder.ts`) so it stays testable without
the harness.

## Conventions to keep

- Relative imports keep a literal `.ts` extension (`./core/dom.ts`) —
  `allowImportingTsExtensions` requires it; don't strip it.
- Keymap sequences are space-joined token strings (`'g g'`, `'y y'`, `'Ctrl+d'`);
  a user override of `''` removes a built-in binding (`mergeKeymap` in
  `src/core/keymap.ts`).
- Multi-key sequences resolve within `SEQUENCE_TIMEOUT_MS` (900 ms); router specs
  use `vi.useFakeTimers()` for this.
- tsconfig is strict with `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`
  — array index reads and optional fields need explicit guards.
- Tests render a minimal `data-*` tree in jsdom matching `DSH_VIM_DOM_CONFIG`
  (`tests/router.spec.tsx`). Engines attach global listeners, so `attach()` results
  are disposed in `afterEach` to avoid leakage between tests.
