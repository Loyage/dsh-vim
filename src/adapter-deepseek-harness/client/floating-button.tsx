/**
 * VimFloatingButton: a small floating action button registered into the
 * frame-wide `shell.overlay` slot. Clicking it opens the keymap editor
 * dialog — the same panel as the `g ?` binding — giving mouse users a
 * discoverable entry point to the keymap settings.
 */

import type { SnapshotSelectorHook, TranslateNS } from '@deepseek-ai/dsh-client-ui-slots'
import type { VimState } from '../../core/types.ts'
import css from './floating-button.module.css'

/** Business face injected by the ui-vim registration. */
export interface VimFloatingButtonInjected {
  /** Selector hook bound to the engine's state store. */
  useVimState: SnapshotSelectorHook<VimState>
  /** Open/close the keymap dialog. */
  setKeymapOpen(open: boolean): void
}

/** Full props: the injected face plus the slot-synthesized translate seat. */
export type VimFloatingButtonProps = VimFloatingButtonInjected & { t: TranslateNS<'vim'> }

/**
 * Render the floating keymap button.
 * Hidden when vim is disabled or the keymap dialog is already open.
 */
export function VimFloatingButton({ useVimState, setKeymapOpen, t }: VimFloatingButtonProps) {
  const enabled = useVimState(s => s.enabled)
  const keymapOpen = useVimState(s => s.keymapOpen)

  if (!enabled || keymapOpen) return null

  return (
    <button
      type="button"
      className={css.button}
      aria-label={t('floatingButton.label')}
      title={t('floatingButton.label')}
      onClick={() => setKeymapOpen(true)}
    >
      <span className={css.icon}>⌨</span>
    </button>
  )
}
