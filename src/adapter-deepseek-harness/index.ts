/**
 * dsh-vim DeepSeek Harness adapter, node half. Registers the durable `ui-vim`
 * settings section when a settings provider exists; the browser half ships via
 * the `./client` entry and is loaded as a Cordis client plugin.
 */

import type { Context } from '@deepseek-ai/cordis'
import { settingsNamespace } from '@deepseek-ai/dsh-settings'
import { VIM_SETTINGS_NAMESPACE } from '../../core/types.ts'
import { VimSettingsSchema } from './schema.ts'

export { VIM_SETTINGS_NAMESPACE } from '../../core/types.ts'
export { VimSettingsSchema } from './schema.ts'
export type { VimSettings } from '../../core/types.ts'

/**
 * Register the durable vim section when a settings provider exists.
 * @param ctx - Host context whose optional settings service owns the section.
 */
export function apply(ctx: Context): void {
  ctx.inject(['settings'], (settingsCtx) => {
    settingsCtx.settings.register(
      settingsNamespace(VIM_SETTINGS_NAMESPACE),
      VimSettingsSchema,
    )
  })
}
