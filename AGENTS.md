# AGENTS.md

Vim-style modal keyboard navigation (`@loyage/dsh-vim`): a framework-agnostic
engine under `src/core/`, plus a source-shipped DeepSeek Harness adapter under
`src/adapter-deepseek-harness/`. Extracted from DeepSeek Harness
`packages/client/ui-vim`; the settings namespace is deliberately `ui-vim` for
compatibility with the original package.

## Commands (pnpm only; pinned to pnpm@11.20.0)

- `pnpm test` — vitest run, jsdom env, `tests/**/*.spec.{ts,tsx}`
- `pnpm typecheck` — `tsc --noEmit`; only includes `src/core`, `src/index.ts`, `tests`
- `pnpm typecheck:adapter` — `tsc -p tsconfig.adapter.json`; also checks `src/adapter-deepseek-harness`
- `pnpm build` — tsdown ESM → `lib/` (gitignored); entry is only `src/index.ts`

CI runs typecheck → test → build on Node 22/24 with `pnpm install --frozen-lockfile`.

## The adapter is source-only here

`src/adapter-deepseek-harness/` imports `@deepseek-ai/*` packages, pinned as
devDependencies so `pnpm typecheck:adapter` can check it in place. It stays
excluded from the core `tsconfig.json` `include`, is not re-exported from
`src/index.ts`, and is not built by tsdown (it compiles inside a DeepSeek
Harness checkout — see `docs/adapter.md`). The core must never import host
packages — hosts plug in via the `VimDeps` / `VimDom` interfaces in
`src/core/types.ts`.

The client entry registers two `shell.overlay` entries: the mode indicator
(`vim-indicator`) and the keymap editor dialog (`vim-keymap-dialog`, opened by
the `g ?` binding / `keymap-editor` action). The dialog talks to the engine only
through injected closures; all editing logic lives in the core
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
