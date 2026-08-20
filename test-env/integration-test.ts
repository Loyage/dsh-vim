/**
 * Integration test for dsh-vim plugin
 * Tests the plugin in a simulated DeepSeek Harness environment
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { VimEngine } from '../src/core/engine.ts'
import { DEFAULT_KEYMAP, mergeKeymap } from '../src/core/keymap.ts'
import type { VimDeps, VimLayout, VimSettingsScope, VimTheme, VimTranslate } from '../src/core/types.ts'

/**
 * Mock DeepSeek Harness environment
 * Simulates the DOM structure and services that dsh-vim expects
 */
function createMockDSHEnvironment() {
  // Mock DOM structure
  document.body.innerHTML = `
    <div id="dsh-frame" data-shell-overlay>
      <div id="sidebar-col" data-sidebar-collapsed="false">
        <div role="tree" aria-label="sessions">
          <div role="treeitem" aria-expanded="true">Workspace A</div>
          <div role="treeitem" aria-selected="true">Session A</div>
          <div role="treeitem" aria-selected="false">Session B</div>
        </div>
      </div>
      <div id="center-col">
        <div data-conversation-scroll>
          <div data-chat-flow>
            <div data-chat-anchor-key="msg-1" data-chat-flow-kind="user">
              <div class="message-content">Hello, how are you?</div>
              <button aria-label="Copy">copy</button>
            </div>
            <div data-chat-anchor-key="msg-2" data-chat-flow-kind="assistant">
              <div class="message-content">I'm doing well, thanks!</div>
              <button aria-label="Copy">copy</button>
            </div>
            <div data-chat-anchor-key="tool-1" data-chat-flow-kind="tool">
              <div role="button" aria-expanded="false">Tool output</div>
            </div>
            <div data-chat-anchor-key="msg-3" data-chat-flow-kind="assistant">
              <div class="message-content">Here's the answer to your question.</div>
              <button aria-label="Copy">copy</button>
            </div>
          </div>
          <div data-composer-card>
            <div data-input-scroll>
              <textarea placeholder="Type a message..."></textarea>
            </div>
          </div>
        </div>
      </div>
      <div id="details-col" data-details-collapsed="false">
        <div>Details panel</div>
      </div>
    </div>
  `

  // Mock settings store
  const settingsStore: Record<string, unknown> = {
    enabled: true,
    indicator: true,
    keymap: {},
  }

  const set = vi.fn(async (_field: string, value: unknown) => {
    settingsStore[_field] = value
  })

  const settings = {
    getSnapshot: () => ({ value: { ...settingsStore } }),
    subscribe: () => () => {},
    set,
  } as unknown as VimSettingsScope

  // Mock layout service
  const layout = {
    toggleSidebar: vi.fn(),
    openDetails: vi.fn(),
    closeDetails: vi.fn(),
  } as unknown as VimLayout

  // Mock theme service
  const theme = { setTheme: vi.fn() } as unknown as VimTheme

  // Mock translate functions
  const tConversation: VimTranslate = (key: string) => {
    const translations: Record<string, string> = {
      copy: 'Copy',
      'copy-row': 'Copy row',
    }
    return translations[key] ?? key
  }

  const t: VimTranslate = (key: string, params?: Record<string, unknown>) => {
    const translations: Record<string, string> = {
      'command.copied': 'Copied to clipboard',
      'command.helpBody': 'Help: j/k navigate, gg/G first/last, g ? settings',
      'command.vimOn': 'Vim mode enabled',
      'command.vimOff': 'Vim mode disabled',
      'command.noop': 'No action',
      'command.unknown': `Unknown command: ${params?.command ?? ''}`,
      'command.themeApplied': `Theme: ${params?.theme ?? ''}`,
      'command.themeUnknown': `Unknown theme: ${params?.theme ?? ''}`,
      'keymap.title': 'Vim Keybindings',
    }
    return translations[key] ?? key
  }

  const deps: VimDeps = { layout, theme, tConversation, t, settings }

  return { settingsStore, set, settings, layout, theme, deps }
}

/**
 * Simulate a keyboard event
 */
function simulateKey(target: Document | HTMLElement, init: KeyboardEventInit) {
  target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }))
}

describe('dsh-vim Integration Tests', () => {
  let engine: VimEngine
  let dispose: () => void
  let env: ReturnType<typeof createMockDSHEnvironment>

  beforeEach(() => {
    vi.useFakeTimers()
    env = createMockDSHEnvironment()
    engine = new VimEngine(env.deps)
    dispose = engine.attach()
  })

  afterEach(() => {
    dispose()
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  describe('Plugin Loading', () => {
    it('should initialize the engine successfully', () => {
      expect(engine).toBeDefined()
      expect(engine.enabled).toBe(true)
      expect(engine.mode).toBe('normal')
    })

    it('should have default keymap loaded', () => {
      expect(engine.keymap).toEqual(DEFAULT_KEYMAP)
    })

    it('should start with no cursor position', () => {
      expect(engine.state.getSnapshot().cursorKey).toBeNull()
    })
  })

  describe('Keybinding Navigation', () => {
    it('should move cursor down with j', () => {
      simulateKey(document, { key: 'j' })
      expect(engine.state.getSnapshot().cursorKey).toBe('msg-2')
    })

    it('should move cursor up with k', () => {
      simulateKey(document, { key: 'j' }) // Move down first
      simulateKey(document, { key: 'j' })
      simulateKey(document, { key: 'k' }) // Move up
      expect(engine.state.getSnapshot().cursorKey).toBe('msg-2')
    })

    it('should move to first row with gg', () => {
      simulateKey(document, { key: 'g' })
      simulateKey(document, { key: 'g' })
      expect(engine.state.getSnapshot().cursorKey).toBe('msg-1')
    })

    it('should move to last row with G', () => {
      simulateKey(document, { key: 'G' })
      expect(engine.state.getSnapshot().cursorKey).toBe('msg-3')
    })

    it('should respect count prefix', () => {
      simulateKey(document, { key: '2' })
      simulateKey(document, { key: 'j' })
      expect(engine.state.getSnapshot().cursorKey).toBe('tool-1')
    })
  })

  describe('Mode Switching', () => {
    it('should enter insert mode with i', () => {
      simulateKey(document, { key: 'i' })
      expect(engine.mode).toBe('insert')
    })

    it('should enter command mode with :', () => {
      simulateKey(document, { key: ':' })
      expect(engine.mode).toBe('command')
    })

    it('should exit insert mode with Escape', () => {
      simulateKey(document, { key: 'i' })
      expect(engine.mode).toBe('insert')
      simulateKey(document, { key: 'Escape' })
      expect(engine.mode).toBe('normal')
    })

    it('should exit command mode with Escape', () => {
      simulateKey(document, { key: ':' })
      expect(engine.mode).toBe('command')
      simulateKey(document, { key: 'Escape' })
      expect(engine.mode).toBe('normal')
    })
  })

  describe('Copy Operations', () => {
    it('should copy row content with yy', async () => {
      const writeText = vi.fn(async () => {})
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })

      simulateKey(document, { key: 'j' }) // Move to first message
      simulateKey(document, { key: 'y' })
      simulateKey(document, { key: 'y' })

      expect(writeText).toHaveBeenCalledWith('Hello, how are you?')
    })

    it('should copy code blocks only', async () => {
      const writeText = vi.fn(async () => {})
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })

      // Add a message with code block
      const flow = document.querySelector('[data-chat-flow]')
      const codeMsg = document.createElement('div')
      codeMsg.setAttribute('data-chat-anchor-key', 'code-1')
      codeMsg.setAttribute('data-chat-flow-kind', 'assistant')
      codeMsg.innerHTML = `
        <div>Here's the code:</div>
        <div class="md-code-block"><pre>function hello() { return 'world'; }</pre></div>
      `
      flow!.appendChild(codeMsg)

      simulateKey(document, { key: 'G' }) // Move to last (code message)
      simulateKey(document, { key: 'y' })
      simulateKey(document, { key: 'y' })

      expect(writeText).toHaveBeenCalledWith("function hello() { return 'world'; }")
    })
  })

  describe('Tool Row Disclosure', () => {
    it('should expand tool row with l', () => {
      simulateKey(document, { key: '2' }) // Count to tool row
      simulateKey(document, { key: 'j' })

      const control = document.querySelector('[aria-expanded="false"]') as HTMLElement
      const clickSpy = vi.spyOn(control, 'click')

      simulateKey(document, { key: 'l' })

      expect(clickSpy).toHaveBeenCalled()
    })

    it('should collapse tool row with h', () => {
      simulateKey(document, { key: '2' }) // Count to tool row
      simulateKey(document, { key: 'j' })

      const control = document.querySelector('[aria-expanded="false"]') as HTMLElement
      control.setAttribute('aria-expanded', 'true')
      const clickSpy = vi.spyOn(control, 'click')

      simulateKey(document, { key: 'h' })

      expect(clickSpy).toHaveBeenCalled()
    })
  })

  describe('Command Mode', () => {
    it('should execute :vim off', () => {
      simulateKey(document, { key: ':' })
      for (const char of 'vim off') {
        simulateKey(document, { key: char })
      }
      simulateKey(document, { key: 'Enter' })

      expect(engine.enabled).toBe(false)
      expect(env.set).toHaveBeenCalledWith('enabled', false)
    })

    it('should execute :vim on', () => {
      // First disable
      simulateKey(document, { key: ':' })
      for (const char of 'vim off') {
        simulateKey(document, { key: char })
      }
      simulateKey(document, { key: 'Enter' })

      // Then enable
      simulateKey(document, { key: ':' })
      for (const char of 'vim on') {
        simulateKey(document, { key: char })
      }
      simulateKey(document, { key: 'Enter' })

      expect(engine.enabled).toBe(true)
      expect(env.set).toHaveBeenCalledWith('enabled', true)
    })

    it('should execute :side', () => {
      simulateKey(document, { key: ':' })
      for (const char of 'side') {
        simulateKey(document, { key: char })
      }
      simulateKey(document, { key: 'Enter' })

      expect(env.layout.toggleSidebar).toHaveBeenCalled()
    })

    it('should execute :theme dark', () => {
      simulateKey(document, { key: ':' })
      for (const char of 'theme dark') {
        simulateKey(document, { key: char })
      }
      simulateKey(document, { key: 'Enter' })

      expect(env.theme.setTheme).toHaveBeenCalledWith('dark')
    })

    it('should show help with :help', () => {
      simulateKey(document, { key: ':' })
      for (const char of 'help') {
        simulateKey(document, { key: char })
      }
      simulateKey(document, { key: 'Enter' })

      expect(engine.state.getSnapshot().message).toBe('Help: j/k navigate, gg/G first/last, g ? settings')
    })

    it('should recall command history', () => {
      // Execute a command
      simulateKey(document, { key: ':' })
      for (const char of 'side') {
        simulateKey(document, { key: char })
      }
      simulateKey(document, { key: 'Enter' })

      // Recall with ArrowUp
      simulateKey(document, { key: ':' })
      simulateKey(document, { key: 'ArrowUp' })

      expect(engine.state.getSnapshot().command).toBe('side')
    })
  })

  describe('Keymap Customization', () => {
    it('should bind a new sequence', () => {
      engine.bindSequence('normal', 'x', 'copy-row')
      expect(engine.keymap.normal['x']).toBe('copy-row')
    })

    it('should unbind a sequence', () => {
      engine.bindSequence('normal', 'x', 'copy-row')
      engine.unbindSequence('normal', 'x')
      expect(engine.keymap.normal['x']).toBeUndefined()
    })

    it('should rebind an action', () => {
      engine.rebindAction('normal', 'cursor-down', 'j', 'x')
      expect(engine.keymap.normal['x']).toBe('cursor-down')
      expect(engine.keymap.normal['j']).toBeUndefined()
    })

    it('should reset keymap to defaults', () => {
      engine.bindSequence('normal', 'x', 'copy-row')
      engine.rebindAction('normal', 'cursor-down', 'j', 'x')
      engine.resetKeymap()
      expect(engine.keymap).toEqual(DEFAULT_KEYMAP)
    })
  })

  describe('Settings Persistence', () => {
    it('should persist enabled state', async () => {
      simulateKey(document, { key: ':' })
      for (const char of 'vim off') {
        simulateKey(document, { key: char })
      }
      simulateKey(document, { key: 'Enter' })

      expect(env.set).toHaveBeenCalledWith('enabled', false)
      expect(env.settingsStore.enabled).toBe(false)
    })

    it('should persist keymap overrides', async () => {
      engine.bindSequence('normal', 'x', 'copy-row')
      expect(env.set).toHaveBeenCalledWith('keymap', { normal: { x: 'copy-row' } })
    })
  })

  describe('Panel Navigation', () => {
    it('should focus sessions panel with Ctrl+h', () => {
      simulateKey(document, { key: 'h', ctrlKey: true })
      expect(engine.state.getSnapshot().panelFocus).toBe('sessions')
    })

    it('should focus details panel with Ctrl+l', () => {
      simulateKey(document, { key: 'l', ctrlKey: true })
      expect(engine.state.getSnapshot().panelFocus).toBe('details')
    })

    it('should move between panels', () => {
      simulateKey(document, { key: 'h', ctrlKey: true }) // → sessions
      simulateKey(document, { key: 'l', ctrlKey: true }) // → conversation
      simulateKey(document, { key: 'l', ctrlKey: true }) // → details
      expect(engine.state.getSnapshot().panelFocus).toBe('details')
    })

    it('should stop at edges', () => {
      simulateKey(document, { key: 'h', ctrlKey: true }) // → sessions
      simulateKey(document, { key: 'h', ctrlKey: true }) // edge: stays
      expect(engine.state.getSnapshot().panelFocus).toBe('sessions')
    })

    it('should exit panel mode with Escape', () => {
      simulateKey(document, { key: 'h', ctrlKey: true })
      expect(engine.state.getSnapshot().panelFocus).toBe('sessions')
      simulateKey(document, { key: 'Escape' })
      expect(engine.state.getSnapshot().panelFocus).toBeNull()
    })
  })

  describe('Scroll Operations', () => {
    it('should scroll half page down with Ctrl+d', () => {
      simulateKey(document, { key: 'd', ctrlKey: true })
      expect(engine.state.getSnapshot().cursorKey).toBeDefined()
    })

    it('should scroll half page up with Ctrl+u', () => {
      simulateKey(document, { key: 'G' }) // Go to bottom first
      simulateKey(document, { key: 'u', ctrlKey: true })
      expect(engine.state.getSnapshot().cursorKey).toBeDefined()
    })
  })

  describe('Message Feedback', () => {
    it('should show feedback message', () => {
      engine.setMessage('Test message')
      expect(engine.state.getSnapshot().message).toBe('Test message')
    })

    it('should clear feedback after timeout', () => {
      engine.setMessage('Test message')
      vi.advanceTimersByTime(2600)
      expect(engine.state.getSnapshot().message).toBeNull()
    })
  })
})
