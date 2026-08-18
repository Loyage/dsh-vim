# DeepSeek Harness adapter

The adapter under `src/adapter-deepseek-harness` wires the framework-agnostic
core into DeepSeek Harness's Cordis client plugin system. It exists so the core
can be built and tested without installing `@deepseek-ai/*` packages; the
adapter itself does import those packages and is therefore built inside a
DeepSeek Harness checkout (or after installing the published `@deepseek-ai/*`
packages as devDependencies).

## Entry points

| Entry | Purpose |
| --- | --- |
| `src/adapter-deepseek-harness/index.ts` | Host-side plugin: registers the durable `ui-vim` settings section. |
| `src/adapter-deepseek-harness/invariant.ts` | Host-side invariant companion. |
| `src/adapter-deepseek-harness/client/index.ts` | Browser-side plugin: mounts the engine, registers the `shell.overlay` indicator, and registers the keybindings settings page (`settings.section`, opened by `g ?`). |

## Loading into a DeepSeek Harness checkout

Copy or link the `src/adapter-deepseek-harness` directory into the harness
repository, then register both halves as normal Cordis plugins. The original
in-tree package used the `dsh.client.inject` manifest for static catalog
generation; an external package instead registers its browser half dynamically
through `ctx.slots.inject` (which the client entry already does).

A minimal `cordis.yml` plugin entry for the host half looks like:

```yaml
plugins:
  dsh-vim:
    $import: '@Loyage/dsh-vim/adapter-deepseek-harness'
  dsh-vim-invariant:
    $import: '@Loyage/dsh-vim/adapter-deepseek-harness/invariant'
```

The browser half is loaded as a client plugin through the harness's client
plugin inventory/loader; the exact invocation depends on your harness version.

## Settings

The adapter keeps the namespace `ui-vim` for compatibility with the original
`@deepseek-ai/dsh-client-ui-vim` package:

```yaml
ui-vim:
  enabled: true
  indicator: true
  keymap:
    normal:
      x: copy-row
      j: ''        # removes the built-in j binding
```

The same `keymap` overrides are what the keybindings settings page writes: rebinding
an action moves the action to the new sequence (the old sequence becomes `''`
when it was a built-in), removing a binding writes `''` for built-ins or drops
the override entry for user-added ones, and "reset defaults" clears the whole
`keymap` field.

## Keybindings settings page

Press `g ?` in normal mode to open the settings panel on the Vim keybindings page
(also bound as the `keymap-editor` action, so it can itself be rebound; the
page also appears as a nav entry in the settings panel). It lists every binding of
the normal and insert modes, rebinds by recording the new key sequence (multi-key
combo within the router's sequence timeout; `Esc` cancels), rejects sequences
already bound to another action or unreachable next to existing combos, removes
bindings, and restores the built-in keymap. The page is registered into the
`settings.section` slot and keeps the engine's router gated (`keymapOpen`) while
it is on screen; the `g ?` navigation to it walks the shell's stable a11y hooks
(the sidebar-foot settings trigger and the nav cell carrying the page's own
localized label) and is best-effort.

## Typechecking the adapter in this repo

The adapter imports `@deepseek-ai/*` packages; since these are now pinned as
devDependencies, `pnpm typecheck:adapter` (`tsc -p tsconfig.adapter.json`)
checks the whole adapter in place. CI and `pnpm typecheck` keep the core-only
scope (`src/core`, `src/index.ts`, `tests`).

## Version compatibility

The DOM adapter default (`DSH_VIM_DOM_CONFIG`) targets the DeepSeek Harness web
shell data hooks:

- `[data-chat-flow]`
- `[data-chat-anchor-key]`
- `[data-chat-flow-kind]`
- `[data-conversation-scroll]`
- `[data-composer-card] textarea` / `[data-input-scroll] textarea`
- `[data-sidebar-collapsed]`
- `[data-details-collapsed]`
- `[data-shell-overlay]` (frame anchor: its parent is the three-column frame, whose first three children are the sidebar / conversation / details columns)
- `[role="tree"] [role="treeitem"]` (session tree: group headers carry `aria-expanded`, sessions carry `aria-selected`)

Panel focus paints plugin-owned markers consumed by the shipped CSS:
`data-vim-panel-focus` (column ring) and `data-vim-panel-selected` (tree cursor row).

These hooks are not a public API; pin the adapter to a harness commit/version
and verify after upgrading.
