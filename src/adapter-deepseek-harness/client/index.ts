/**
 * dsh-vim DeepSeek Harness adapter, browser half: mounts the VimEngine (mode
 * machine + keymap + cursor + actions) and registers the mode indicator into
 * the frame-wide `shell.overlay` slot. All listeners are ctx.effect-owned, so
 * HMR disposal tears the engine down cleanly.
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
import { VimEngine } from '../../../core/engine.ts'
import { VIM_SETTINGS_NAMESPACE } from '../../../core/types.ts'
import type { VimDeps, VimSettings, VimSettingsScope } from '../../../core/types.ts'
import type { VimIndicatorInjected } from './indicator.tsx'
import { VimIndicator } from './indicator.tsx'
import { en, NS, zh, type VimKey } from './locales.ts'

export { VimIndicator } from './indicator.tsx'
export type { VimIndicatorInjected } from './indicator.tsx'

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
  })
}
