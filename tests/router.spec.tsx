/**
 * VimKeyboard router integration over a minimal rendered tree: cursor
 * motions with counters, gg/G edges, tool disclosure h/l, copy via the
 * message action button, composer focus + insert pass-through, Escape
 * return, command-mode execution with history, IME and browser-combo
 * arbitration, and sequence timeout reset.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { VimEngine } from '../src/core/engine.ts'
import type { VimDeps, VimLayout, VimSettingsScope, VimTheme, VimTranslate } from '../src/core/types.ts'

/** Minimal chat tree mirroring the DeepSeek Harness shell's data-* hooks,
 *  including the three-column frame and the session tree in the sidebar column. */
function mountTree(): void {
  document.body.innerHTML = `
    <div id="dsh-frame">
      <div id="sidebar-col">
        <div role="tree" aria-label="sessions">
          <div role="treeitem" aria-expanded="true">Workspace A</div>
          <div role="treeitem" aria-selected="true">Session A</div>
          <div role="treeitem" aria-selected="false">Session B</div>
        </div>
      </div>
      <div id="center-col">
        <div data-conversation-scroll>
          <div data-chat-flow>
            <div data-chat-anchor-key="u1" data-chat-flow-kind="user"><div class="message-body">user output</div><button aria-label="Copy">copy</button></div>
            <div data-chat-anchor-key="a1" data-chat-flow-kind="assistant"><button aria-label="Copy">copy</button></div>
            <div data-chat-anchor-key="t1" data-chat-flow-kind="tool"><div role="button" aria-expanded="false">tool</div></div>
            <div data-chat-anchor-key="a2" data-chat-flow-kind="assistant"><button aria-label="Copy">copy</button></div>
          </div>
          <div data-composer-card>
            <div data-input-scroll><textarea></textarea></div>
          </div>
        </div>
      </div>
      <div id="details-col"><div>details</div></div>
      <div data-shell-overlay></div>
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
  const t: VimTranslate = (key: string, params?: Record<string, unknown>) => {
    if (key === 'command.themeApplied') return `theme:${String(params?.theme)}`
    if (key === 'command.helpBody') return 'HELP'
    if (key === 'command.vimOn') return 'ON'
    if (key === 'command.vimOff') return 'OFF'
    return key
  }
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

describe('VimKeyboard router', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    mountTree()
  })
  afterEach(() => {
    for (const dispose of liveEngines.splice(0)) dispose()
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('moves the cursor with j/k and paints the row', () => {
    const { engine } = makeBench()
    key(document, { key: 'j' })
    expect(engine.state.getSnapshot().cursorKey).toBe('a1')
    expect(document.querySelector('[data-vim-cursor]')?.getAttribute('data-chat-anchor-key')).toBe('a1')
    key(document, { key: 'j' })
    expect(engine.state.getSnapshot().cursorKey).toBe('t1')
    key(document, { key: 'k' })
    expect(engine.state.getSnapshot().cursorKey).toBe('a1')
  })

  it('honors a leading counter on motions and clamps at the edges', () => {
    const { engine } = makeBench()
    key(document, { key: '2' })
    key(document, { key: 'j' })
    expect(engine.state.getSnapshot().cursorKey).toBe('t1')
    key(document, { key: '3' })
    key(document, { key: 'j' })
    expect(engine.state.getSnapshot().cursorKey).toBe('a2') // clamped to last
    key(document, { key: '9' })
    key(document, { key: 'k' })
    expect(engine.state.getSnapshot().cursorKey).toBe('u1') // clamped to first
  })

  it('supports gg/G and the zz family', () => {
    const { engine } = makeBench()
    key(document, { key: 'g' })
    key(document, { key: 'g' })
    expect(engine.state.getSnapshot().cursorKey).toBe('u1')
    key(document, { key: 'G' })
    expect(engine.state.getSnapshot().cursorKey).toBe('a2')
    key(document, { key: 'z' })
    key(document, { key: 'z' })
    expect(engine.state.getSnapshot().cursorKey).toBe('a2')
  })

  it('h/l fold and unfold tool rows through their disclosure control', () => {
    const { engine } = makeBench()
    key(document, { key: 'j' })
    key(document, { key: 'j' }) // cursor on t1
    expect(engine.state.getSnapshot().cursorKey).toBe('t1')
    const control = document.querySelector('[aria-expanded="false"]') as HTMLElement
    const click = vi.spyOn(control, 'click').mockImplementation(() => {
      control.setAttribute('aria-expanded', 'true')
    })
    key(document, { key: 'l' })
    expect(click).toHaveBeenCalledTimes(1)
    // Already expanded: l does not re-click.
    key(document, { key: 'l' })
    expect(click).toHaveBeenCalledTimes(1)
    key(document, { key: 'h' })
    expect(click).toHaveBeenCalledTimes(2)
  })

  it('y then a copies message content via tag selection', () => {
    const { engine } = makeBench()
    const button = document.querySelector('button[aria-label="Copy"]') as HTMLButtonElement
    const writeText = vi.fn(async (_text: string) => {})
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    // First y enters tag mode
    key(document, { key: 'y' })
    expect(engine.state.getSnapshot().copyTagsActive).toBe(true)
    // Press 'a' to copy the first block
    key(document, { key: 'a' })
    expect(button).not.toBeNull()
    expect(writeText).toHaveBeenCalledWith('user output')
    expect(engine.state.getSnapshot().copyTagsActive).toBe(false)
    expect(engine.state.getSnapshot().message).toBe('command.copied')
  })

  it('y then Escape cancels tag selection', () => {
    const { engine } = makeBench()
    const writeText = vi.fn(async (_text: string) => {})
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    key(document, { key: 'y' })
    expect(engine.state.getSnapshot().copyTagsActive).toBe(true)
    key(document, { key: 'Escape' })
    expect(engine.state.getSnapshot().copyTagsActive).toBe(false)
    expect(writeText).not.toHaveBeenCalled()
  })

  it('clears transient feedback after the toast has faded', () => {
    const { engine } = makeBench()
    engine.setMessage('Copied')
    expect(engine.state.getSnapshot().message).toBe('Copied')
    vi.advanceTimersByTime(2600)
    expect(engine.state.getSnapshot().message).toBeNull()
  })

  it('y then b copies code block when message has text and code', () => {
    const { engine } = makeBench()
    const row = document.querySelector('[data-chat-anchor-key="u1"]') as HTMLElement
    row.innerHTML = '<div>Edit file.ts</div><div class="md-code-block"><div>typescript</div><pre>const answer = 42\n</pre><button>copy</button></div>'
    const writeText = vi.fn(async (_text: string) => {})
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    key(document, { key: 'y' })
    expect(engine.state.getSnapshot().copyTagsActive).toBe(true)
    // a = text div, b = code block
    key(document, { key: 'b' })
    expect(writeText).toHaveBeenCalledWith('const answer = 42')
    expect(engine.state.getSnapshot().message).toBe('command.copied')
  })

  it('y then a copies text block when message has text and code', () => {
    const { engine } = makeBench()
    const row = document.querySelector('[data-chat-anchor-key="u1"]') as HTMLElement
    row.innerHTML = '<div>Edit file.ts</div><div class="md-code-block"><div>typescript</div><pre>const answer = 42\n</pre><button>copy</button></div>'
    const writeText = vi.fn(async (_text: string) => {})
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    key(document, { key: 'y' })
    expect(engine.state.getSnapshot().copyTagsActive).toBe(true)
    key(document, { key: 'a' })
    expect(writeText).toHaveBeenCalledWith('Edit file.ts')
    expect(engine.state.getSnapshot().message).toBe('command.copied')
  })

  it('insert mode passes keys through and Escape returns to normal', () => {
    const { engine } = makeBench()
    const textarea = document.querySelector('textarea') as HTMLTextAreaElement
    textarea.focus()
    expect(engine.mode).toBe('insert')
    expect(document.querySelector('[data-vim-composer-focus]')).not.toBeNull()
    // Insert mode: 'j' must NOT move the cursor.
    key(document, { key: 'j' })
    expect(engine.state.getSnapshot().cursorKey).toBeNull()
    key(document, { key: 'Escape' })
    expect(engine.mode).toBe('normal')
    expect(document.activeElement).toBe(document.body)
    expect(document.querySelector('[data-vim-composer-focus]')).toBeNull()
  })

  it('i focuses the composer and enters insert mode', () => {
    const { engine } = makeBench()
    key(document, { key: 'i' })
    expect(engine.mode).toBe('insert')
    expect(document.activeElement).toBe(document.querySelector('textarea'))
    expect(document.querySelector('[data-vim-composer-focus]')).not.toBeNull()
  })

  it('half-page scrolling also moves the selected message', () => {
    const { engine } = makeBench()
    key(document, { key: 'd', ctrlKey: true })
    expect(engine.state.getSnapshot().cursorKey).toBe('t1')
    key(document, { key: 'u', ctrlKey: true })
    expect(engine.state.getSnapshot().cursorKey).toBe('u1')
  })

  it('Ctrl+h focuses the sessions panel; j/k move the tree cursor, Enter opens', () => {
    const { engine } = makeBench()
    key(document, { key: 'h', ctrlKey: true })
    expect(engine.state.getSnapshot().panelFocus).toBe('sessions')
    // Seed cursor on the current session row (Session A, index 1).
    expect(engine.state.getSnapshot().panelCursor).toBe(1)
    expect(document.querySelector('[data-vim-panel-selected]')?.textContent).toContain('Session A')
    expect(document.querySelector('[data-vim-panel-focus]')).not.toBeNull()
    key(document, { key: 'j' })
    expect(engine.state.getSnapshot().panelCursor).toBe(2)
    expect(document.querySelector('[data-vim-panel-selected]')?.textContent).toContain('Session B')
    // While the tree is focused, j/k must NOT move the message cursor.
    expect(engine.state.getSnapshot().cursorKey).toBeNull()
    key(document, { key: 'k' })
    expect(engine.state.getSnapshot().panelCursor).toBe(1)
    // Enter on the selected session row opens it and returns to conversation.
    const openSpy = vi.spyOn(document.querySelectorAll('[role="treeitem"]')[1] as HTMLElement, 'click')
    key(document, { key: 'Enter' })
    expect(openSpy).toHaveBeenCalledTimes(1)
    expect(engine.state.getSnapshot().panelFocus).toBeNull()
    expect(engine.state.getSnapshot().panelCursor).toBe(-1)
    expect(document.querySelector('[data-vim-panel-focus]')).toBeNull()
    expect(document.querySelector('[data-vim-panel-selected]')).toBeNull()
  })

  it('Ctrl+h/l move the panel focus and stop at the edges', () => {
    const { engine } = makeBench()
    key(document, { key: 'h', ctrlKey: true }) // null → sessions
    expect(engine.state.getSnapshot().panelFocus).toBe('sessions')
    key(document, { key: 'h', ctrlKey: true }) // edge: stays
    expect(engine.state.getSnapshot().panelFocus).toBe('sessions')
    key(document, { key: 'l', ctrlKey: true }) // → conversation
    expect(engine.state.getSnapshot().panelFocus).toBe('conversation')
    key(document, { key: 'l', ctrlKey: true }) // → details
    expect(engine.state.getSnapshot().panelFocus).toBe('details')
    key(document, { key: 'l', ctrlKey: true }) // edge: stays
    expect(engine.state.getSnapshot().panelFocus).toBe('details')
    key(document, { key: 'h', ctrlKey: true }) // → conversation
    expect(engine.state.getSnapshot().panelFocus).toBe('conversation')
    // From null, Ctrl+l jumps right to details.
    key(document, { key: 'h', ctrlKey: true })
    key(document, { key: 'h', ctrlKey: true })
    key(document, { key: 'Escape' })
    expect(engine.state.getSnapshot().panelFocus).toBeNull()
    key(document, { key: 'l', ctrlKey: true })
    expect(engine.state.getSnapshot().panelFocus).toBe('details')
  })

  it('Enter on a workspace group header toggles it and keeps the panel focused', () => {
    const { engine } = makeBench()
    key(document, { key: 'h', ctrlKey: true })
    const headerSpy = vi.spyOn(document.querySelectorAll('[role="treeitem"]')[0] as HTMLElement, 'click')
    key(document, { key: 'k' }) // cursor to the header (index 0)
    expect(engine.state.getSnapshot().panelCursor).toBe(0)
    key(document, { key: 'Enter' })
    expect(headerSpy).toHaveBeenCalledTimes(1)
    expect(engine.state.getSnapshot().panelFocus).toBe('sessions')
  })

  it('Esc exits panel focus and clears the highlights', () => {
    const { engine } = makeBench()
    key(document, { key: 'h', ctrlKey: true })
    expect(engine.state.getSnapshot().panelFocus).toBe('sessions')
    key(document, { key: 'Escape' })
    expect(engine.state.getSnapshot().panelFocus).toBeNull()
    expect(engine.state.getSnapshot().panelCursor).toBe(-1)
    expect(document.querySelector('[data-vim-panel-focus]')).toBeNull()
    expect(document.querySelector('[data-vim-panel-selected]')).toBeNull()
  })

  it('a focused editable enters insert mode through focusin', () => {
    const { engine } = makeBench()
    const textarea = document.querySelector('textarea') as HTMLTextAreaElement
    textarea.focus()
    expect(engine.mode).toBe('insert')
  })

  it('command mode collects input, executes on Enter, and recalls history', () => {
    const { engine, layout, theme } = makeBench()
    key(document, { key: ':' })
    expect(engine.mode).toBe('command')
    for (const char of 'theme dark') key(document, { key: char })
    expect(engine.state.getSnapshot().command).toBe('theme dark')
    key(document, { key: 'Enter' })
    expect(theme.setTheme).toHaveBeenCalledWith('dark')
    expect(engine.mode).toBe('normal')
    // History recall: : again, ArrowUp restores the last line.
    key(document, { key: ':' })
    key(document, { key: 'ArrowUp' })
    expect(engine.state.getSnapshot().command).toBe('theme dark')
    key(document, { key: 'Escape' })
    expect(engine.mode).toBe('normal')
    // side command drives the layout service.
    key(document, { key: ':' })
    for (const char of 'side') key(document, { key: char })
    key(document, { key: 'Enter' })
    expect(layout.toggleSidebar).toHaveBeenCalled()
  })

  it('vim on/off persists through the settings scope', async () => {
    const { engine, set, settingsStore } = makeBench()
    key(document, { key: ':' })
    for (const char of 'vim off') key(document, { key: char })
    key(document, { key: 'Enter' })
    expect(set).toHaveBeenCalledWith('enabled', false)
    expect(engine.enabled).toBe(false)
    expect(settingsStore.enabled).toBe(false)
    // Disabled: keys are ignored.
    key(document, { key: 'j' })
    expect(engine.state.getSnapshot().cursorKey).toBeNull()
  })

  it('ignores IME composition and unregistered browser combos', () => {
    const { engine } = makeBench()
    key(document, { key: 'Process', isComposing: true, keyCode: 229 })
    key(document, { key: 'w', ctrlKey: true })
    expect(engine.state.getSnapshot().cursorKey).toBeNull()
    expect(engine.mode).toBe('normal')
  })

  it('resets a stale sequence after the timeout', () => {
    const { engine } = makeBench()
    key(document, { key: 'g' })
    vi.advanceTimersByTime(1000)
    key(document, { key: 'g' })
    expect(engine.state.getSnapshot().cursorKey).toBeNull()
  })

  it('non-matching sequences reset without side effects', () => {
    const { engine } = makeBench()
    key(document, { key: 'g' })
    key(document, { key: 'x' })
    expect(engine.state.getSnapshot().cursorKey).toBeNull()
  })

  it('dispose removes the listeners', () => {
    const { engine, dispose } = makeBench()
    dispose()
    key(document, { key: 'j' })
    expect(engine.state.getSnapshot().cursorKey).toBeNull()
  })
})
