/**
 * Keymap editor integration specs: `g ?` opens the editor gate (the editor
 * itself lives in the settings panel, so the gate clears on Escape),
 * normal-mode actions are inert while it is open, the recording gate keeps
 * captured keys away from vim, and the engine editing API
 * (bind/unbind/rebind/reset) persists overrides and refreshes the merged
 * keymap both on the engine and in the publishable state store.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { VimEngine } from '../src/core/engine.ts'
import { DEFAULT_KEYMAP } from '../src/core/keymap.ts'
import type { VimDeps, VimLayout, VimSettingsScope, VimTheme, VimTranslate } from '../src/core/types.ts'

/** Minimal chat tree mirroring the DeepSeek Harness shell's data-* hooks. */
function mountTree(): void {
  document.body.innerHTML = `
    <div data-conversation-scroll>
      <div data-chat-flow>
        <div data-chat-anchor-key="u1" data-chat-flow-kind="user"><button aria-label="Copy">copy</button></div>
        <div data-chat-anchor-key="a1" data-chat-flow-kind="assistant"><button aria-label="Copy">copy</button></div>
        <div data-chat-anchor-key="t1" data-chat-flow-kind="tool"><div role="button" aria-expanded="false">tool</div></div>
        <div data-chat-anchor-key="a2" data-chat-flow-kind="assistant"><button aria-label="Copy">copy</button></div>
      </div>
      <div data-composer-card>
        <div data-input-scroll><textarea></textarea></div>
      </div>
    </div>
  `
}

function makeBench() {
  const settingsStore: Record<string, unknown> = {
    enabled: true,
    indicator: true,
    keymap: {},
  }
  const set = vi.fn(async (_field: string, value: unknown) => { settingsStore[_field] = value })
  const settings = {
    getSnapshot: () => ({ value: { ...settingsStore } }),
    subscribe: () => () => {},
    set,
  } as unknown as VimSettingsScope

  const layout = {
    toggleSidebar: vi.fn(),
    openDetails: vi.fn(),
    closeDetails: vi.fn(),
  } as unknown as VimLayout
  const theme = { setTheme: vi.fn() } as unknown as VimTheme
  const tConversation: VimTranslate = (key: string) => (key === 'copy' ? 'Copy' : key)
  const t: VimTranslate = (key: string) => key
  const deps: VimDeps = { layout, theme, tConversation, t, settings }
  const engine = new VimEngine(deps)
  const dispose = engine.attach()
  liveEngines.push(dispose)
  return { engine, dispose, layout, theme, set, settingsStore }
}

/** Every attach() from this spec file, disposed between tests to avoid listener accumulation. */
const liveEngines: Array<() => void> = []

function key(target: Document | HTMLElement, init: KeyboardEventInit): void {
  target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }))
}

function openEditor(): void {
  key(document, { key: 'g' })
  key(document, { key: '?' })
}

describe('keymap editor', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    mountTree()
  })
  afterEach(() => {
    for (const dispose of liveEngines.splice(0)) dispose()
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('binds g ? to keymap-editor in the defaults', () => {
    expect(DEFAULT_KEYMAP.normal['g ?']).toBe('keymap-editor')
  })

  it('g ? opens the editor and Escape releases the gate', () => {
    const { engine } = makeBench()
    openEditor()
    expect(engine.state.getSnapshot().keymapOpen).toBe(true)
    // Open-only: pressing `g ?` again while the editor is on screen must not
    // ungates the router (the section unmount owns the close transition).
    openEditor()
    expect(engine.state.getSnapshot().keymapOpen).toBe(true)
    key(document, { key: 'Escape' })
    expect(engine.keymapOpen).toBe(false)
  })

  it('Escape closes the editor gate', () => {
    const { engine } = makeBench()
    openEditor()
    key(document, { key: 'Escape' })
    expect(engine.keymapOpen).toBe(false)
  })

  it('blocks normal-mode actions while the editor gate is open', () => {
    const { engine } = makeBench()
    openEditor()
    key(document, { key: 'j' })
    expect(engine.state.getSnapshot().cursorKey).toBeNull()
    key(document, { key: 'g' })
    key(document, { key: 'g' })
    expect(engine.state.getSnapshot().cursorKey).toBeNull()
  })

  it('bindSequence adds a binding and persists the override', () => {
    const { engine, set, settingsStore } = makeBench()
    engine.bindSequence('normal', 'x', 'copy-row')
    expect(set).toHaveBeenCalledWith('keymap', { normal: { x: 'copy-row' } })
    expect(settingsStore.keymap).toEqual({ normal: { x: 'copy-row' } })
    expect(engine.keymap.normal['x']).toBe('copy-row')
    expect(engine.state.getSnapshot().keymap.normal['x']).toBe('copy-row')
  })

  it('unbindSequence removes a built-in binding via an empty override', () => {
    const { engine, set } = makeBench()
    engine.unbindSequence('normal', 'j')
    expect(set).toHaveBeenCalledWith('keymap', { normal: { j: '' } })
    expect(engine.keymap.normal['j']).toBeUndefined()
    expect(engine.keymap.normal['k']).toBe('cursor-up')
  })

  it('rebindAction moves an action and refreshes the merged keymap', () => {
    const { engine, set } = makeBench()
    engine.rebindAction('normal', 'cursor-down', 'j', 'x')
    expect(set).toHaveBeenCalledWith('keymap', { normal: { x: 'cursor-down', j: '' } })
    expect(engine.keymap.normal['x']).toBe('cursor-down')
    expect(engine.keymap.normal['j']).toBeUndefined()
    expect(engine.state.getSnapshot().keymap.normal['x']).toBe('cursor-down')
    // The new binding actually dispatches.
    key(document, { key: 'x' })
    expect(engine.state.getSnapshot().cursorKey).toBe('a1')
  })

  it('resetKeymap restores the defaults', () => {
    const { engine, set } = makeBench()
    engine.rebindAction('normal', 'cursor-down', 'j', 'x')
    engine.resetKeymap()
    expect(set).toHaveBeenLastCalledWith('keymap', {})
    expect(engine.keymap.normal).toEqual(DEFAULT_KEYMAP.normal)
  })

  it('recording gates the router until released', () => {
    const { engine } = makeBench()
    engine.setRecording(true)
    key(document, { key: 'j' })
    expect(engine.state.getSnapshot().cursorKey).toBeNull()
    engine.setRecording(false)
    key(document, { key: 'j' })
    expect(engine.state.getSnapshot().cursorKey).toBe('a1')
  })
})
