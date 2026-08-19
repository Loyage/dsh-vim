/**
 * VimIndicator: the mode pill registered into the frame-wide shell.overlay
 * slot. Renders the current mode, the vim cursor row kind, the live command
 * buffer (command mode), and transient command feedback; hides when the
 * durable `indicator` preference is off.
 */

import type { SnapshotSelectorHook, TranslateNS } from '@deepseek-ai/dsh-client-ui-slots'
import type { VimState } from '../../core/types.ts'
import type { VimKey } from './locales.ts'
import css from './indicator.module.css'

/** Business face injected by the ui-vim registration. */
export interface VimIndicatorInjected {
  /** Selector hook bound to the engine's state store. */
  useVimState: SnapshotSelectorHook<VimState>
}

/** Full props: the injected face plus the slot-synthesized translate seat. */
export type VimIndicatorProps = VimIndicatorInjected & { t: TranslateNS<'vim'> }

/** Kind label key by row kind. */
const KIND_KEYS: Record<string, VimKey> = {
  user: 'cursor.user',
  assistant: 'cursor.assistant',
  tool: 'cursor.tool',
}

/** Mode label key by mode. */
const MODE_KEYS: Record<string, VimKey> = {
  normal: 'indicator.normal',
  insert: 'indicator.insert',
  command: 'indicator.command',
}

/**
 * Render the vim status pill.
 * @param props - injected store hook + translate seat.
 */
export function VimIndicator({ useVimState, t }: VimIndicatorProps) {
  const enabled = useVimState(s => s.enabled)
  const indicator = useVimState(s => s.indicator)
  const mode = useVimState(s => s.mode)
  const cursorKind = useVimState(s => s.cursorKind)
  const command = useVimState(s => s.command)
  const message = useVimState(s => s.message)

  if (!indicator) return null
  const modeLabel = enabled ? (MODE_KEYS[mode] ?? 'indicator.normal') : 'indicator.disabled'
  const kind = cursorKind === null ? null : KIND_KEYS[cursorKind] ?? 'cursor.row'
  return (
    <>
      <div className={css.pill} data-vim-mode={enabled ? mode : 'disabled'} role="status" aria-live="polite">
        <span className={css.mode}>{t(modeLabel)}</span>
        {mode === 'command' && enabled && <span className={css.command}>&nbsp;:{command}</span>}
        {kind !== null && mode !== 'command' && <span className={css.kind}>{t(kind)}</span>}
      </div>
      {message !== null && <div className={css.message} role="status" aria-live="polite">{message}</div>}
    </>
  )
}
