/**
 * dsh-vim DeepSeek Harness adapter, browser half: mounts the VimEngine (mode
 * machine + keymap + cursor + actions) and registers the mode indicator into
 * the frame-wide `shell.overlay` slot. The keybinding editor lives as the
 * `keybindings` page of the settings panel (`settings.section` slot); the
 * `g ?` binding and the editor page keep the router gated while on screen.
 * All listeners are ctx.effect-owned, so HMR disposal tears the engine down
 * cleanly.
 */
import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'
import type { Translate } from '@deepseek-ai/dsh-client-ui-slots'
import { bindSnapshotSelector } from '@deepseek-ai/dsh-client-web-react'
// Type-only: pulls the locale plugin's Context merge (ctx.locale).
import type {} from '@deepseek-ai/dsh-client-locale/client'
// Type-only: pulls the settings plugin's Context merge (ctx.settingsScope)
// and the settings slot contract types.
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
// Type-only: pulls the layout plugin's Context merge (ctx.layout).
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
// Type-only: pulls the theme plugin's Context merge (ctx.theme).
import type {} from '@deepseek-ai/dsh-client-ui-theme/client'
import { VimEngine } from '../../core/engine.ts'
import { VIM_SETTINGS_NAMESPACE } from '../../core/types.ts'
import type { VimDeps, VimSettings, VimSettingsScope } from '../../core/types.ts'
import type { VimIndicatorInjected } from './indicator.tsx'
import { VimIndicator } from './indicator.tsx'
import type { VimKeymapSectionInjected } from './keymap-section.tsx'
import { VimKeymapSection } from './keymap-section.tsx'
import { en, NS, zh, type VimKey } from './locales.ts'

export { VimIndicator } from './indicator.tsx'
export type { VimIndicatorInjected } from './indicator.tsx'
export { VimKeymapSection } from './keymap-section.tsx'
export type { VimKeymapSectionInjected } from './keymap-section.tsx'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    /** The vim plugin's indicator and command feedback copy. */
    vim: VimKey
  }
}

/** Required services (cordis fiber inject — the loader passes all module exports as an object plugin). */
export const inject = ['slots', 'layout', 'locale', 'connection', 'remote', 'settingsScope', 'theme', 'sessions']

/**
 * Best-effort: open the settings panel on the keybindings section. The shell
 * keeps modal open state and the active section component-local, so this
 * walks the rendered tree through stable a11y hooks: the sidebar-foot trigger
 * is the dialog-capable button hosting a path-based icon (the composer's
 * context meter also declares `aria-haspopup="dialog"`, but its icon is
 * circle-based), and the keybindings nav cell is found by its plugin-owned
 * localized label. Never throws; a failed navigation just leaves the engine's
 * gate closed until Escape.
 * @param navLabel - the current-locale keybindings section label.
 */
function openKeymapSettings(navLabel: string): void {
  try {
    const trigger = Array.from(document.querySelectorAll<HTMLButtonElement>('button[aria-haspopup="dialog"]'))
      .find(button => button.querySelector('svg path') !== null)
    if (trigger === undefined) return
    if (trigger.getAttribute('aria-expanded') !== 'true') trigger.click()
    // The panel renders in the next frame; pick the keybindings nav cell then.
    requestAnimationFrame(() => {
      const panel = document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]')
      if (panel === null) return
      const cell = Array.from(panel.querySelectorAll<HTMLButtonElement>('button'))
        .find(button => (button.textContent ?? '').trim() === navLabel)
      if (cell !== undefined && cell.getAttribute('aria-current') !== 'true') cell.click()
    })
  } catch {
    // Best-effort navigation must never break the vim key flow.
  }
}

/**
 * Client plugin body: register dictionaries, mount the engine, seat the
 * indicator overlay entry, and register the keybindings settings page.
 * @param ctx - client root context.
 */
export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-vim: dictionaries')
  ctx.inject([...inject], (scope: ClientContext) => {
    const settings = scope.settingsScope.bind<VimSettings>({ namespace: VIM_SETTINGS_NAMESPACE }) as unknown as VimSettingsScope
    const deps: VimDeps = {
      layout: scope.layout,
      theme: scope.theme,
      // The conversation dictionary is boot-registered; bind reads the
      // active locale at call time, so early binding is safe.
      tConversation: scope.locale.bind('conversation') as Translate,
      t: scope.locale.bind(NS) as Translate,
      settings,
      // `g ?` opens the editor: bring the settings panel to the keybindings
      // page (best-effort DOM walk through the shell's a11y hooks).
      onKeymapEditorOpen: () => openKeymapSettings(deps.t('keymap.title')),
      // Ctrl+j/k: move through the session list (stop at edges, no wrap).
      // With no current session both directions open the first row.
      onSwitchSession: (direction) => {
        try {
          const list = scope.sessions.list.getSnapshot()
          const { ids, current } = list
          if (ids.length === 0) return
          if (current === undefined) {
            const first = ids[0]
            if (first !== undefined) scope.sessions.open(first)
            return
          }
          const index = ids.indexOf(current)
          if (index === -1) return
          const next = ids[index + direction]
          if (next !== undefined) scope.sessions.open(next)
        } catch {
          // Best-effort: session switching must never break the vim key flow.
        }
      },
    }
    const engine = new VimEngine(deps)
    scope.effect(() => engine.attach(), 'dsh-vim: engine listeners')

    // The nav label is locale-following at call time; the settings shell
    // re-reads section labels on locale change (ledger re-registration),
    // and the `g ?` navigation helper resolves the current-locale text.
    scope.slots.inject('shell.overlay', () => scope.slots.register({
      name: 'shell.overlay',
      id: 'vim-indicator',
      order: 9999,
      locale: NS,
      inject: (): VimIndicatorInjected => ({
        useVimState: bindSnapshotSelector(engine.state),
      }),
    }, VimIndicator))

    scope.slots.inject('settings.section', () => scope.slots.register({
      name: 'settings.section',
      id: 'keybindings',
      order: 30,
      label: () => deps.t('keymap.title'),
      locale: NS,
      inject: (): VimKeymapSectionInjected => ({
        useVimState: bindSnapshotSelector(engine.state),
        // Gate management only: `g ?` navigation rides the engine's
        // onKeymapEditorOpen hook, so the section itself never navigates.
        setKeymapOpen: (open) => engine.setKeymapOpen(open),
        setKeyRecording: (active) => engine.setRecording(active),
        rebindAction: (mode, action, oldSequence, newSequence) => engine.rebindAction(mode, action, oldSequence, newSequence),
        unbindSequence: (mode, sequence) => engine.unbindSequence(mode, sequence),
        resetKeymap: () => engine.resetKeymap(),
      }),
    }, VimKeymapSection))
  })
}
