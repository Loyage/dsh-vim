/**
 * KeyRecorder: capture-phase key listener for the keymap dialog's "rebind"
 * flow. Normalizes keydowns to keymap tokens (the same `tokenOf` the router
 * uses), accumulates multi-key sequences with the router's sequence timeout,
 * commits the captured sequence on pause, and cancels on Esc. While a
 * recorder is active the engine keeps the router gated (`engine.recording`),
 * so captured keys never reach vim actions.
 */

import { SEQUENCE_TIMEOUT_MS } from './keymap.ts'
import { tokenOf } from './router.ts'

/** Recorder events; the owner owns lifecycle (start/stop). */
export interface KeyRecorderCallbacks {
  /** Live preview: the tokens captured so far (also fired on start). */
  onChange(tokens: string[]): void
  /** Idle timeout elapsed: the captured sequence is final. */
  onCommit(sequence: string): void
  /** Esc pressed: recording aborted, nothing committed. */
  onCancel(): void
}

/** A single capture session; one instance can be restarted. */
export class KeyRecorder {
  private tokens: string[] = []
  private timer: ReturnType<typeof setTimeout> | undefined
  private detach: (() => void) | undefined

  constructor(private readonly callbacks: KeyRecorderCallbacks) {}

  /** Start listening for a fresh capture; any previous session is dropped. */
  start(): void {
    this.stop()
    this.callbacks.onChange([])
    const onKeyDown = (event: KeyboardEvent): void => { this.onKeyDown(event) }
    document.addEventListener('keydown', onKeyDown, true)
    this.detach = () => { document.removeEventListener('keydown', onKeyDown, true) }
  }

  /** Stop listening and drop the pending capture without committing. */
  stop(): void {
    if (this.detach !== undefined) this.detach()
    this.detach = undefined
    if (this.timer !== undefined) clearTimeout(this.timer)
    this.timer = undefined
    this.tokens = []
  }

  private onKeyDown(event: KeyboardEvent): void {
    const token = tokenOf(event)
    if (token === 'Esc') {
      // Capture-phase ownership: the settings shell closes its dialog on
      // document Escape, so cancel must swallow the event entirely — a
      // recording session stays on screen when the user aborts it.
      event.preventDefault()
      event.stopPropagation()
      this.stop()
      this.callbacks.onCancel()
      return
    }
    if (token === null) return
    event.preventDefault()
    this.tokens.push(token)
    this.callbacks.onChange([...this.tokens])
    this.restartTimer()
  }

  private restartTimer(): void {
    if (this.timer !== undefined) clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      this.timer = undefined
      const sequence = this.tokens.join(' ')
      this.stop()
      this.callbacks.onCommit(sequence)
    }, SEQUENCE_TIMEOUT_MS)
  }
}
