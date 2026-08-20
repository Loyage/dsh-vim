/**
 * VimKeyboard: the document-level capture listener. Normalizes raw keydown
 * events to keymap tokens, arbitrates against typing/IME/browser combos,
 * accumulates multi-key sequences with a timeout, parses leading counters,
 * and dispatches resolved actions to the engine.
 */

import type { VimEngine } from './engine.ts'
import { SEQUENCE_TIMEOUT_MS } from './keymap.ts'

/** Normalize one keydown to a keymap token; null when the key is not addressable. */
export function tokenOf(e: KeyboardEvent): string | null {
  if (e.key === 'Escape') return 'Esc'
  if (e.key === 'Enter') return 'Enter'
  if (e.key === 'Backspace') return 'Backspace'
  if (e.key === 'Tab') return 'Tab'
  if (e.key === ' ') return 'Space'
  if (e.ctrlKey && !e.altKey && !e.metaKey) {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
    return `Ctrl+${key}`
  }
  if (e.key.length === 1) return e.key
  if (e.key.startsWith('Arrow')) return e.key
  return null
}

/** A single pending key sequence plus its leading count. */
interface Pending {
  tokens: string[]
  count: string
  timer: ReturnType<typeof setTimeout> | undefined
}

/** The capture-phase keyboard router. One instance per engine. */
export class VimKeyboard {
  private pending: Pending = { tokens: [], count: '', timer: undefined }

  constructor(private readonly engine: VimEngine) {}

  /** Register listeners; returns the disposer (fiber unload / HMR safety). */
  attach(): () => void {
    const onKeyDown = (event: KeyboardEvent): void => { this.onKeyDown(event) }
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      this.reset()
    }
  }

  private onKeyDown(event: KeyboardEvent): void {
    const engine = this.engine
    if (!engine.enabled) return
    // Key capture (rebind recording) owns the keyboard while active: the
    // recorder's own document-capture listener runs after this one.
    if (engine.recording) return
    // IME composition: keys belong to the input method, never to vim.
    if (event.isComposing || event.keyCode === 229) return

    const mode = engine.mode
    if (mode === 'insert') {
      const token = tokenOf(event)
      if (token === 'Esc') {
        event.preventDefault()
        engine.exitInsert()
      }
      return // every other key stays native in insert mode
    }
    if (mode === 'command') {
      this.handleCommandKey(event)
      return
    }
    this.handleNormalKey(event)
  }


  // ── command mode ─────────────────────────────────────────────────────────

  private handleCommandKey(event: KeyboardEvent): void {
    const token = tokenOf(event)
    if (token === 'Esc' || token === 'Ctrl+c') {
      event.preventDefault()
      this.engine.cancelCommand()
      return
    }
    if (token === 'Enter') {
      event.preventDefault()
      this.engine.runCommand()
      return
    }
    if (token === 'Backspace') {
      event.preventDefault()
      this.engine.commandBackspace()
      return
    }
    if (token === 'ArrowUp') {
      event.preventDefault()
      this.engine.commandHistoryMove(1)
      return
    }
    if (token === 'ArrowDown') {
      event.preventDefault()
      this.engine.commandHistoryMove(-1)
      return
    }
    // Printable single characters (no modifiers) build the command line.
    if (token === 'Space') {
      event.preventDefault()
      this.engine.appendCommand(' ')
      return
    }
    if (token !== null && token.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault()
      this.engine.appendCommand(token)
    }
  }

  // ── normal mode ──────────────────────────────────────────────────────────

  /**
   * Keys while a panel is focused. Esc leaves panel mode; Ctrl+h/l move the
   * focus between panels; on the sessions panel j/k move the tree cursor and
   * Enter activates it. On the other panels everything falls through to the
   * normal keymap (message navigation still works under a focus ring).
   */
  private handlePanelKey(event: KeyboardEvent): void {
    if (event.metaKey || event.altKey) return
    const token = tokenOf(event)
    if (token === 'Esc') {
      event.preventDefault()
      this.engine.panelExit()
      return
    }
    if (token === 'Ctrl+h' || token === 'Ctrl+l') {
      // Fixed while a panel is focused (the keymap still owns them in normal
      // mode). Direct call: no re-entry through handleNormalKey.
      event.preventDefault()
      this.engine.panelFocusMove(token === 'Ctrl+h' ? -1 : 1)
      return
    }
    if (this.engine.panelFocus === 'sessions') {
      if (token === 'j') {
        event.preventDefault()
        this.engine.panelCursorMove(1)
        return
      }
      if (token === 'k') {
        event.preventDefault()
        this.engine.panelCursorMove(-1)
        return
      }
      if (token === 'Enter') {
        event.preventDefault()
        this.engine.panelActivate()
        return
      }
      return // everything else stays native while the tree is focused
    }
    this.handleNormalKey(event)
  }

  private handleNormalKey(event: KeyboardEvent): void {
    // Panel focus owns j/k/Enter/Esc and h/l movement; everything else stays
    // native (or falls through to normal key handling for the other panels).
    if (this.engine.panelFocus !== null) {
      this.handlePanelKey(event)
      return
    }
    
    // Copy-tag mode: intercept single letter keys for targeted copy
    if (this.engine.state.getSnapshot().copyTagsActive) {
      const token = tokenOf(event)
      if (token !== null && token.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault()
        this.engine.handleCopyTagKey(token)
        return
      }
      // Escape or any other key cancels tag mode
      if (token === 'Esc' || token === 'Ctrl+c') {
        event.preventDefault()
        this.engine.handleCopyTagKey('')
        return
      }
      return
    }
    
    // Streaming/paging re-renders may have replaced the cursor row element;
    // re-paint the highlight cheaply on every keystroke (attribute set only
    // when the row or its marker changed).
    this.engine.refreshCursor()
    // Browser/system modifier combos pass through unless the keymap claims
    // them (Cmd on macOS is never claimed).
    if (event.metaKey) return
    if (event.altKey) return
    const token = tokenOf(event)
    if (token === null) return
    if (token === 'Tab') return // preserve tab traversal
    if (event.ctrlKey && !this.engine.ctrlTokens.has(token)) return

    const keymap = this.engine.keymap.normal
    // Leading digits build a repeat count while nothing else is pending.
    if (token.length === 1 && token >= '0' && token <= '9') {
      if (this.pending.tokens.length === 0) {
        this.pending.count += token
        this.restartTimer()
        return
      }
      this.reset()
      return
    }

    const tokens = [...this.pending.tokens, token]
    const joined = tokens.join(' ')
    const action = keymap[joined]
    if (action !== undefined) {
      // While the keymap dialog is open only its toggle and Escape act;
      // every other binding is inert so typing in the dialog stays native.
      if (this.engine.keymapOpen && action !== 'keymap-editor' && action !== 'escape') {
        this.reset()
        return
      }
      const count = this.pending.count === '' ? 1 : parseInt(this.pending.count, 10)
      this.reset()
      event.preventDefault()
      this.engine.dispatch(action, Number.isFinite(count) ? count : 1)
      return
    }
    // Prefix of a longer sequence: keep waiting within the timeout.
    if (Object.keys(keymap).some(sequence => sequence.startsWith(`${joined} `))) {
      this.pending.tokens = tokens
      this.restartTimer()
      return
    }
    this.reset()
  }

  private restartTimer(): void {
    if (this.pending.timer !== undefined) clearTimeout(this.pending.timer)
    this.pending.timer = setTimeout(() => { this.reset() }, SEQUENCE_TIMEOUT_MS)
  }

  private reset(): void {
    if (this.pending.timer !== undefined) clearTimeout(this.pending.timer)
    this.pending = { tokens: [], count: '', timer: undefined }
  }
}
