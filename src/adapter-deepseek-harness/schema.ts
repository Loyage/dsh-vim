/** Durable `ui-vim` section schema registered with the DeepSeek Harness host settings. */

import z from '@deepseek-ai/schemastery'
import {
  VIM_ENABLED_FIELD,
  VIM_INDICATOR_FIELD,
  VIM_KEYMAP_FIELD,
  type VimSettings,
} from '../../core/types.ts'

/** Durable vim schema; also the wire envelope the browser scope validates against. */
export const VimSettingsSchema: z<VimSettings> = z.object({
  [VIM_ENABLED_FIELD]: z.boolean().default(true),
  [VIM_INDICATOR_FIELD]: z.boolean().default(true),
  // A dict of dict of any keeps the section editable by hand in settings.yaml
  // without forcing the plugin to re-ship a schema per binding.
  [VIM_KEYMAP_FIELD]: z.dict(z.dict(z.any())).default({}),
})
