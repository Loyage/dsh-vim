/**
 * dsh-vim DeepSeek Harness adapter, browser half: mounts the VimEngine (mode
 * machine + keymap + cursor + actions), registers the mode indicator into the
 * frame-wide `shell.overlay` slot, and seats the keymap editor dialog (`g ?`)
 * that lists and customizes every binding. All listeners are ctx.effect-owned,
 * so HMR disposal tears the engine down cleanly.
 */
import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'
import type { Translate } from '@deepseek-ai/dsh-client-ui-slots'
import { bindSnapshotSelector } from '@deepseek-ai/dsh-client-web-react'
// Type-only: pulls the locale plugin's Context merge (ctx.locale).
import type {} from '@deepseek-ai/dsh-client-locale/client'
// Type-only: pulls the settings plugin's Context merge (ctx.settingsScope).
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
import type { VimKeymapDialogInjected } from './keymap-dialog.tsx'
import { VimKeymapDialog } from './keymap-dialog.tsx'
import type { VimFloatingButtonInjected } from './floating-button.tsx'
import { VimFloatingButton } from './floating-button.tsx'
import { en, NS, zh, type VimKey } from './locales.ts'

export { VimIndicator } from './indicator.tsx'
export type { VimIndicatorInjected } from './indicator.tsx'
export { VimKeymapDialog } from './keymap-dialog.tsx'
export type { VimKeymapDialogInjected } from './keymap-dialog.tsx'
export { VimFloatingButton } from './floating-button.tsx'
export type { VimFloatingButtonInjected } from './floating-button.tsx'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    /** The vim plugin's indicator and command feedback copy. */
    vim: VimKey
  }
}

/** Required services (cordis fiber inject — the loader passes all module exports as an object plugin). */
export const inject = ['slots', 'layout', 'locale', 'connection', 'remote', 'settingsScope', 'theme']

/**
 * Client plugin body: register dictionaries, mount the engine, and seat the
 * indicator overlay entry.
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
    }
    const engine = new VimEngine(deps)
    scope.effect(() => engine.attach(), 'dsh-vim: engine listeners')
    scope.slots.inject('shell.overlay', () => scope.slots.register({
      name: 'shell.overlay',
      id: 'vim-indicator',
      order: 9999,
      locale: NS,
      inject: (): VimIndicatorInjected => ({
        useVimState: bindSnapshotSelector(engine.state),
      }),
    }, VimIndicator))
    scope.slots.inject('shell.overlay', () => scope.slots.register({
      name: 'shell.overlay',
      id: 'vim-keymap-dialog',
      order: 9000,
      locale: NS,
      inject: (): VimKeymapDialogInjected => ({
        useVimState: bindSnapshotSelector(engine.state),
        setKeymapOpen: (open) => engine.setKeymapOpen(open),
        setKeyRecording: (active) => engine.setRecording(active),
        rebindAction: (mode, action, oldSequence, newSequence) => engine.rebindAction(mode, action, oldSequence, newSequence),
        unbindSequence: (mode, sequence) => engine.unbindSequence(mode, sequence),
        resetKeymap: () => engine.resetKeymap(),
      }),
    }, VimKeymapDialog))
    scope.slots.inject('shell.overlay', () => scope.slots.register({
      name: 'shell.overlay',
      id: 'vim-floating-button',
      order: 9998,
      locale: NS,
      inject: (): VimFloatingButtonInjected => ({
        useVimState: bindSnapshotSelector(engine.state),
        setKeymapOpen: (open) => engine.setKeymapOpen(open),
      }),
    }, VimFloatingButton))
  })
}
