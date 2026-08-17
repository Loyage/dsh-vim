/**
 * VimKeymapDialog: the keymap editor modal registered into the frame-wide
 * `shell.overlay` slot. Lists every binding of the current mode (merged
 * defaults + user overrides), rebinds an action by recording the new key
 * sequence (multi-key with the router's sequence timeout), removes bindings,
 * and restores the built-in keymap. The engine keeps the router gated while
 * the dialog is open (only `g ?` and Escape act) and while a sequence is
 * being recorded, so editing never fires vim actions behind the dialog.
 */

import { useEffect, useRef, useState } from 'react'
import type { SnapshotSelectorHook, TranslateNS } from '@deepseek-ai/dsh-client-ui-slots'
import type { VimActionId } from '../../core/keymap.ts'
import { bindingConflict, isShadowedSequence } from '../../core/keymap-edit.ts'
import { KeyRecorder } from '../../core/recorder.ts'
import type { VimMode, VimState } from '../../core/types.ts'
import type { VimKey } from './locales.ts'
import css from './keymap-dialog.module.css'

/** Business face injected by the ui-vim registration. */
export interface VimKeymapDialogInjected {
  /** Selector hook bound to the engine's state store. */
  useVimState: SnapshotSelectorHook<VimState>
  /** Open/close the dialog (the engine's `keymap-editor` action drives it too). */
  setKeymapOpen(open: boolean): void
  /** Gate the router while a new sequence is being recorded. */
  setKeyRecording(active: boolean): void
  /** Move `action` from `oldSequence` to `newSequence` in one atomic update. */
  rebindAction(mode: VimMode, action: VimActionId, oldSequence: string, newSequence: string): void
  /** Remove a binding (built-ins via the empty-override convention). */
  unbindSequence(mode: VimMode, sequence: string): void
  /** Restore every built-in binding. */
  resetKeymap(): void
}

/** Full props: the injected face plus the slot-synthesized translate seat. */
export type VimKeymapDialogProps = VimKeymapDialogInjected & { t: TranslateNS<'vim'> }

/** The modes with editable bindings (command mode has none). */
const EDITABLE_MODES: VimMode[] = ['normal', 'insert']

/** Mode label key by mode (reuses the indicator's mode vocabulary). */
const MODE_TAB_KEYS: Record<VimMode, VimKey> = {
  normal: 'indicator.normal',
  insert: 'indicator.insert',
  command: 'indicator.command',
}

/** Action id → locale label key; the Record type forces a complete mapping. */
const ACTION_LABEL_KEYS: Record<VimActionId, VimKey> = {
  'cursor-down': 'action.cursor-down',
  'cursor-up': 'action.cursor-up',
  'cursor-first': 'action.cursor-first',
  'cursor-last': 'action.cursor-last',
  'fold': 'action.fold',
  'unfold': 'action.unfold',
  'scroll-half-down': 'action.scroll-half-down',
  'scroll-half-up': 'action.scroll-half-up',
  'scroll-cursor-center': 'action.scroll-cursor-center',
  'scroll-cursor-top': 'action.scroll-cursor-top',
  'scroll-cursor-bottom': 'action.scroll-cursor-bottom',
  'focus-insert': 'action.focus-insert',
  'focus-append': 'action.focus-append',
  'focus-insert-start': 'action.focus-insert-start',
  'focus-append-end': 'action.focus-append-end',
  'focus-newline': 'action.focus-newline',
  'copy-row': 'action.copy-row',
  'row-enter': 'action.row-enter',
  'toggle-sidebar': 'action.toggle-sidebar',
  'toggle-details': 'action.toggle-details',
  'goto-conversation': 'action.goto-conversation',
  'command-line': 'action.command-line',
  'escape': 'action.escape',
  'toggle-enabled': 'action.toggle-enabled',
  'keymap-editor': 'action.keymap-editor',
}

/** One in-flight rebind capture. */
interface Recording {
  /** The sequence currently being rebound (the row shown in capture state). */
  sequence: string
  /** The action being rebound. */
  action: VimActionId
}

/**
 * Render the keymap editor modal (null unless open).
 * @param props - injected store hook + engine callbacks + translate seat.
 */
export function VimKeymapDialog({ useVimState, setKeymapOpen, setKeyRecording, rebindAction, unbindSequence, resetKeymap, t }: VimKeymapDialogProps) {
  const open = useVimState(s => s.keymapOpen)
  const keymap = useVimState(s => s.keymap)
  const [tab, setTab] = useState<VimMode>('normal')
  const [recording, setRecording] = useState<Recording | null>(null)
  const [captured, setCaptured] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const recorderRef = useRef<KeyRecorder | null>(null)
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  /** End any in-flight capture and release the router gate. */
  const stopRecording = (): void => {
    recorderRef.current?.stop()
    recorderRef.current = null
    setKeyRecording(false)
    setRecording(null)
    setCaptured([])
  }

  // Focus the dialog when it opens; clear transient state when it closes.
  useEffect(() => {
    if (open) {
      dialogRef.current?.focus()
      return
    }
    stopRecording()
    setError(null)
    setConfirmReset(false)
  }, [open])

  // Unmount safety: never leave the router gated or a timer pending.
  useEffect(() => () => {
    stopRecording()
    if (confirmTimer.current !== undefined) clearTimeout(confirmTimer.current)
  }, [])

  /** Validate and apply a recorded sequence to the current binding row. */
  const commitRebind = (action: VimActionId, oldSequence: string, newSequence: string): void => {
    const modeKeymap = keymap[tab]
    const conflict = bindingConflict(modeKeymap, newSequence, action)
    if (conflict !== null) {
      stopRecording()
      setError(t('keymap.conflict', { action: t(ACTION_LABEL_KEYS[conflict]) }))
      return
    }
    if (isShadowedSequence(modeKeymap, newSequence)) {
      stopRecording()
      setError(t('keymap.shadowed'))
      return
    }
    stopRecording()
    rebindAction(tab, action, oldSequence, newSequence)
  }

  /** Start recording a new sequence for `action` currently on `sequence`. */
  const startRecording = (sequence: string, action: VimActionId): void => {
    // Switching rows mid-capture: drop the previous recorder first.
    recorderRef.current?.stop()
    setError(null)
    setCaptured([])
    setRecording({ sequence, action })
    setKeyRecording(true)
    const recorder = new KeyRecorder({
      onChange: setCaptured,
      onCommit: (newSequence) => commitRebind(action, sequence, newSequence),
      onCancel: stopRecording,
    })
    recorderRef.current = recorder
    recorder.start()
  }

  const handleDelete = (sequence: string): void => {
    setError(null)
    unbindSequence(tab, sequence)
  }

  const handleReset = (): void => {
    // A pending capture must not commit against the freshly reset keymap.
    stopRecording()
    if (!confirmReset) {
      setConfirmReset(true)
      if (confirmTimer.current !== undefined) clearTimeout(confirmTimer.current)
      confirmTimer.current = setTimeout(() => setConfirmReset(false), 3000)
      return
    }
    if (confirmTimer.current !== undefined) clearTimeout(confirmTimer.current)
    confirmTimer.current = undefined
    setConfirmReset(false)
    setError(null)
    resetKeymap()
  }

  if (!open) return null

  const entries = Object.entries(keymap[tab])

  return (
    <div className={css.overlay} data-vim-keymap-dialog>
      <div
        className={css.dialog}
        role="dialog"
        aria-modal="true"
        aria-label={t('keymap.title')}
        tabIndex={-1}
        ref={dialogRef}
      >
        <header className={css.header}>
          <h2 className={css.title}>{t('keymap.title')}</h2>
          <button type="button" className={css.close} onClick={() => { setError(null); setKeymapOpen(false) }}>
            {t('keymap.close')}
          </button>
        </header>
        <div className={css.tabs} role="tablist" aria-label={t('keymap.title')}>
          {EDITABLE_MODES.map(mode => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={tab === mode}
              className={tab === mode ? css.tabActive : css.tab}
              onClick={() => { stopRecording(); setTab(mode); setError(null) }}
            >
              {t(MODE_TAB_KEYS[mode])}
            </button>
          ))}
        </div>
        {entries.length === 0 ? (
          <p className={css.empty}>{t('keymap.emptyMode')}</p>
        ) : (
          <ul className={css.list}>
            {entries.map(([sequence, action]) => {
              const isRecording = recording?.sequence === sequence
              return (
                <li key={sequence} className={isRecording ? css.rowRecording : css.row}>
                  <span className={css.kbd}>{sequence}</span>
                  <span className={css.action}>{t(ACTION_LABEL_KEYS[action])}</span>
                  <span className={css.controls}>
                    {isRecording ? (
                      <>
                        <span className={css.capture} data-recording="true">
                          {captured.length > 0 ? captured.join(' ') : t('keymap.recording')}
                        </span>
                        <button type="button" className={css.button} onClick={stopRecording}>
                          {t('keymap.cancel')}
                        </button>
                      </>
                    ) : (
                      <>
                        <button type="button" className={css.button} onClick={() => startRecording(sequence, action)}>
                          {t('keymap.rebind')}
                        </button>
                        <button type="button" className={css.button} onClick={() => handleDelete(sequence)}>
                          {t('keymap.delete')}
                        </button>
                      </>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
        {recording !== null && <p className={css.hint}>{t('keymap.recordingHint')}</p>}
        {error !== null && <p className={css.error} role="alert">{error}</p>}
        <footer className={css.footer}>
          <button type="button" className={css.reset} onClick={handleReset}>
            {confirmReset ? t('keymap.resetConfirm') : t('keymap.reset')}
          </button>
        </footer>
      </div>
    </div>
  )
}
