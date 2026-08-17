/**
 * KeyRecorder unit specs: single- and multi-key capture with the router's
 * sequence timeout, commit-on-pause, Esc cancellation, non-addressable key
 * pass-through, and listener detachment on stop().
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SEQUENCE_TIMEOUT_MS } from '../src/core/keymap.ts'
import { KeyRecorder } from '../src/core/recorder.ts'

describe('KeyRecorder', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  function key(init: KeyboardEventInit): void {
    document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }))
  }

  it('commits a single key after the idle timeout', () => {
    const onChange = vi.fn()
    const onCommit = vi.fn()
    const onCancel = vi.fn()
    const recorder = new KeyRecorder({ onChange, onCommit, onCancel })
    recorder.start()
    key({ key: 'j' })
    expect(onChange).toHaveBeenLastCalledWith(['j'])
    vi.advanceTimersByTime(SEQUENCE_TIMEOUT_MS + 1)
    expect(onCommit).toHaveBeenCalledWith('j')
    expect(onCancel).not.toHaveBeenCalled()
    recorder.stop()
  })

  it('accumulates a multi-key sequence within the timeout', () => {
    const onCommit = vi.fn()
    const recorder = new KeyRecorder({ onChange: vi.fn(), onCommit, onCancel: vi.fn() })
    recorder.start()
    key({ key: 'g' })
    vi.advanceTimersByTime(SEQUENCE_TIMEOUT_MS - 100)
    key({ key: 'g' })
    vi.advanceTimersByTime(SEQUENCE_TIMEOUT_MS + 1)
    expect(onCommit).toHaveBeenCalledWith('g g')
    recorder.stop()
  })

  it('captures Ctrl combos as Ctrl+ tokens', () => {
    const onCommit = vi.fn()
    const recorder = new KeyRecorder({ onChange: vi.fn(), onCommit, onCancel: vi.fn() })
    recorder.start()
    key({ key: 'd', ctrlKey: true })
    vi.advanceTimersByTime(SEQUENCE_TIMEOUT_MS + 1)
    expect(onCommit).toHaveBeenCalledWith('Ctrl+d')
    recorder.stop()
  })

  it('cancels on Escape without committing and detaches the listener', () => {
    const onCommit = vi.fn()
    const onCancel = vi.fn()
    const recorder = new KeyRecorder({ onChange: vi.fn(), onCommit, onCancel })
    recorder.start()
    key({ key: 'g' })
    key({ key: 'Escape' })
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onCommit).not.toHaveBeenCalled()
    key({ key: 'j' })
    vi.advanceTimersByTime(SEQUENCE_TIMEOUT_MS + 1)
    expect(onCommit).not.toHaveBeenCalled()
  })

  it('ignores non-addressable keys', () => {
    const onChange = vi.fn()
    const onCommit = vi.fn()
    const recorder = new KeyRecorder({ onChange, onCommit, onCancel: vi.fn() })
    recorder.start()
    key({ key: 'F5' })
    key({ key: 'Alt', altKey: true })
    expect(onChange).toHaveBeenCalledTimes(1) // only the start() preview
    vi.advanceTimersByTime(SEQUENCE_TIMEOUT_MS + 1)
    expect(onCommit).not.toHaveBeenCalled()
    recorder.stop()
  })

  it('stop() detaches the listener without committing', () => {
    const onCommit = vi.fn()
    const recorder = new KeyRecorder({ onChange: vi.fn(), onCommit, onCancel: vi.fn() })
    recorder.start()
    recorder.stop()
    key({ key: 'j' })
    vi.advanceTimersByTime(SEQUENCE_TIMEOUT_MS + 1)
    expect(onCommit).not.toHaveBeenCalled()
  })
})
