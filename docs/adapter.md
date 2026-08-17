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
| `src/adapter-deepseek-harness/client/index.ts` | Browser-side plugin: mounts the engine and registers the `shell.overlay` indicator. |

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
    $import: '@loyage/dsh-vim/adapter-deepseek-harness'
  dsh-vim-invariant:
    $import: '@loyage/dsh-vim/adapter-deepseek-harness/invariant'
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

These hooks are not a public API; pin the adapter to a harness commit/version
and verify after upgrading.
