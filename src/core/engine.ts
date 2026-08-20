/**
 * VimEngine: the modal keyboard engine. Owns the publishable state store, the
 * merged keymap, the vim cursor over conversation rows, composer focus, and
 * every action implementation. The keyboard router (router.ts) normalizes
 * raw events and calls back into this class; the indicator subscribes to the
 * state store.
 */

import { createVimDom, type VimDomConfig } from './dom.ts'
import * as keymapEdit from './keymap-edit.ts'
import { ctrlTokensOf, DEFAULT_KEYMAP, mergeKeymap, type VimActionId, type VimKeymap, type VimKeymapOverrides } from './keymap.ts'
import { createVimStateStore, type VimStateStore } from './state.ts'
import type { ComposerFocusKind, PanelFocus, VimDeps, VimMode, VimSettings } from './types.ts'
import { VIM_KEYMAP_FIELD } from './types.ts'
import { VimKeyboard } from './router.ts'

/** Composer state kept between gestures so `i` can preserve the caret position. */
interface ComposerMemory {
  caret: number
}

/**
 * The engine. One instance per plugin fiber; HMR disposes the fiber and the
 * engine's listeners with it (everything is registered through ctx.effect).
 */
export class VimEngine {
  readonly state: VimStateStore = createVimStateStore()
  private readonly dom
  private keyboard: VimKeyboard | undefined
  private mergedKeymap: VimKeymap = DEFAULT_KEYMAP
  private overrides: VimKeymapOverrides = {}
  private cursorKey: string | null = null
  private cursorIndex = 0
  private commandHistory: string[] = []
  private commandHistoryIndex = -1
  private composerMemory: ComposerMemory = { caret: 0 }
  private messageTimer: ReturnType<typeof setTimeout> | undefined
  /** True while the keymap dialog records a new sequence; gates the router. */
  recording = false
  /** Copy-tag mode: maps labels to elements for targeted copy. */
  private copyTagLabels: Map<string, HTMLElement> = new Map()
  private copyTagOverlays: HTMLElement[] = []

  constructor(private readonly deps: VimDeps, domConfig?: VimDomConfig) {
    this.dom = deps.dom ?? createVimDom(domConfig)
    this.adoptSettings()
  }

  // ── public faces (router + indicator + tests) ────────────────────────────

  get mode(): VimMode {
    return this.state.getSnapshot().mode
  }

  get enabled(): boolean {
    return this.state.getSnapshot().enabled
  }

  /** Whether the keymap editor dialog is open. */
  get keymapOpen(): boolean {
    return this.state.getSnapshot().keymapOpen
  }

  get keymap(): VimKeymap {
    return this.mergedKeymap
  }

  /** The focused panel (null = normal message navigation). */
  get panelFocus(): PanelFocus | null {
    return this.state.getSnapshot().panelFocus
  }

  /** Ctrl+<token> set registered by the current keymap (router arbitration). */
  get ctrlTokens(): ReadonlySet<string> {
    return ctrlTokensOf(this.mergedKeymap)
  }

  /** The vim cursor row (resolved fresh; falls back to a clamped index). */
  currentRow(): HTMLElement | null {
    return this.dom.rowByKey(this.dom.conversationRows(), this.cursorKey, this.cursorIndex)
  }

  /** Register keyboard + focus listeners; returns the disposer. */
  attach(): () => void {
    this.keyboard = new VimKeyboard(this)
    const disposers: Array<() => void> = [this.keyboard.attach()]
    const onFocusIn = (event: FocusEvent): void => {
      const target = event.target
      if (!(target instanceof HTMLElement)) return
      // Focus into an editable surface = insert mode (vim typing rule);
      // focus anywhere else while insert/command = back to normal.
      if (this.dom.isEditable(target)) this.setMode('insert')
      else if (this.mode !== 'normal') this.setMode('normal')
    }
    document.addEventListener('focusin', onFocusIn, true)
    disposers.push(() => document.removeEventListener('focusin', onFocusIn, true))
    // Keep the merged keymap + switches in sync with the durable section.
    const off = this.deps.settings.subscribe(() => this.adoptSettings())
    disposers.push(off)
    return () => {
      if (this.messageTimer !== undefined) clearTimeout(this.messageTimer)
      for (const dispose of disposers) dispose()
    }
  }

  /** Run one action by id (router entry; also testable directly). */
  dispatch(action: VimActionId, count = 1): void {
    switch (action) {
      case 'cursor-down': this.moveCursor(1, count); break
      case 'cursor-up': this.moveCursor(-1, count); break
      case 'cursor-first': this.moveCursorTo(0); break
      case 'cursor-last': this.moveCursorTo(-1); break
      case 'fold': this.toggleDisclosure('collapse'); break
      case 'unfold': this.toggleDisclosure('expand'); break
      case 'scroll-half-down': this.scrollHalf(1); break
      case 'scroll-half-up': this.scrollHalf(-1); break
      case 'scroll-cursor-center': this.scrollCursor('center'); break
      case 'scroll-cursor-top': this.scrollCursor('start'); break
      case 'scroll-cursor-bottom': this.scrollCursor('end'); break
      case 'focus-insert': this.focusComposer('insert'); break
      case 'focus-append': this.focusComposer('append'); break
      case 'focus-insert-start': this.focusComposer('insert-start'); break
      case 'focus-append-end': this.focusComposer('append-end'); break
      case 'focus-newline': this.focusComposer('newline'); break
      case 'copy-row': this.copyRow(); break
      case 'row-enter': this.rowEnter(); break
      case 'toggle-sidebar': this.toggleSidebar(); break
      case 'toggle-details': this.toggleDetails(); break
      case 'goto-conversation': this.gotoConversation(); break
      case 'panel-left': this.panelFocusMove(-1); break
      case 'panel-right': this.panelFocusMove(1); break
      case 'command-line': this.setMode('command'); break
      case 'escape': this.handleEscape(); break
      case 'toggle-enabled': this.setEnabled(!this.enabled); break
      // Open-only: the editor lives in the settings panel, so the gate is
      // cleared by the section unmount (closing the panel / leaving the
      // page), never by pressing `g ?` again while it is on screen. The
      // host hook brings the editor surface into view (best-effort).
      case 'keymap-editor':
        this.setKeymapOpen(true)
        this.deps.onKeymapEditorOpen?.()
        break
    }
  }

  // ── modes ────────────────────────────────────────────────────────────────

  setMode(mode: VimMode): void {
    const current = this.state.getSnapshot()
    if (current.mode === mode && mode !== 'command') return
    this.state.update((draft) => {
      draft.mode = mode
      draft.command = ''
    })
    this.dom.paintComposerFocus(mode === 'insert')
  }

  /** Exit insert mode: blur the editable and return to normal. */
  exitInsert(): void {
    const active = document.activeElement
    if (active instanceof HTMLElement && active !== document.body) active.blur()
    this.setMode('normal')
  }

  /** Exit command mode without executing. */
  cancelCommand(): void {
    this.setMode('normal')
    this.commandHistoryIndex = -1
  }

  setEnabled(enabled: boolean): void {
    this.state.update((draft) => { draft.enabled = enabled })
    void this.deps.settings.set('enabled', enabled)
  }

  setMessage(message: string | null): void {
    if (this.messageTimer !== undefined) {
      clearTimeout(this.messageTimer)
      this.messageTimer = undefined
    }
    this.state.update((draft) => { draft.message = message })
    if (message !== null) {
      this.messageTimer = setTimeout(() => {
        this.messageTimer = undefined
        this.state.update((draft) => { draft.message = null })
      }, 2600)
    }
  }

  // ── keymap editor ────────────────────────────────────────────────────────

  /** Open or close the keymap editor dialog. */
  setKeymapOpen(open: boolean): void {
    this.state.update((draft) => { draft.keymapOpen = open })
  }

  /** Gate the router while the editor records a new key sequence. */
  setRecording(recording: boolean): void {
    this.recording = recording
  }

  /** Bind `sequence` → `action` in one mode and persist the override. */
  bindSequence(mode: VimMode, sequence: string, action: VimActionId): void {
    const normalized = keymapEdit.normalizeSequence(sequence)
    if (normalized === '') return
    this.applyOverrides(keymapEdit.setBinding(this.overrides, mode, normalized, action))
  }

  /** Remove a binding (built-ins via the empty-override convention). */
  unbindSequence(mode: VimMode, sequence: string): void {
    this.applyOverrides(keymapEdit.removeBinding(this.overrides, mode, sequence, DEFAULT_KEYMAP))
  }

  /** Move `action` from `oldSequence` to `newSequence` in one atomic update. */
  rebindAction(mode: VimMode, action: VimActionId, oldSequence: string, newSequence: string): void {
    const normalized = keymapEdit.normalizeSequence(newSequence)
    if (normalized === '') return
    this.applyOverrides(keymapEdit.rebindAction(this.overrides, mode, action, oldSequence, normalized, DEFAULT_KEYMAP))
  }

  /** Restore every built-in binding. */
  resetKeymap(): void {
    this.applyOverrides(keymapEdit.resetOverrides())
  }

  private applyOverrides(overrides: VimKeymapOverrides): void {
    this.overrides = overrides
    this.mergedKeymap = mergeKeymap(DEFAULT_KEYMAP, overrides)
    this.state.update((draft) => { draft.keymap = this.mergedKeymap })
    void this.deps.settings.set(VIM_KEYMAP_FIELD, overrides)
  }

  // ── command line ─────────────────────────────────────────────────────────

  appendCommand(char: string): void {
    this.state.update((draft) => { draft.command += char })
  }

  commandBackspace(): void {
    this.state.update((draft) => { draft.command = draft.command.slice(0, -1) })
  }

  /** Move through command history; returns the recalled line. */
  commandHistoryMove(direction: 1 | -1): void {
    const history = this.commandHistory
    if (history.length === 0) return
    const next = Math.max(-1, Math.min(history.length - 1, this.commandHistoryIndex + direction))
    this.commandHistoryIndex = next
    this.state.update((draft) => {
      draft.command = next === -1 ? '' : history[next] ?? ''
    })
  }

  /** Execute the command buffer and record it in history. */
  runCommand(): void {
    const line = this.state.getSnapshot().command.trim()
    this.setMode('normal')
    this.commandHistoryIndex = -1
    if (line === '') return
    this.commandHistory.push(line)
    if (this.commandHistory.length > 50) this.commandHistory.splice(0, this.commandHistory.length - 50)
    void this.executeCommand(line)
  }

  // ── cursor ───────────────────────────────────────────────────────────────

  private moveCursor(direction: 1 | -1, count: number): void {
    const rows = this.dom.conversationRows()
    if (rows.length === 0) return
    const current = this.dom.rowByKey(rows, this.cursorKey, this.cursorIndex)
    const index = current === null ? this.cursorIndex : rows.indexOf(current)
    const target = Math.max(0, Math.min(rows.length - 1, index + direction * count))
    this.placeCursor(rows, target)
  }

  private moveCursorTo(edge: 0 | -1): void {
    const rows = this.dom.conversationRows()
    if (rows.length === 0) return
    this.placeCursor(rows, edge === -1 ? rows.length - 1 : 0)
  }

  private placeCursor(rows: HTMLElement[], index: number, scroll = true): void {
    const row = rows[Math.max(0, Math.min(rows.length - 1, index))]
    if (row === undefined) return
    this.cursorKey = this.dom.rowKey(row)
    this.cursorIndex = index
    this.dom.paintCursor(row)
    if (scroll) this.dom.scrollRowIntoView(row, 'nearest')
    this.state.update((draft) => {
      draft.cursorKey = this.cursorKey
      draft.cursorKind = this.dom.rowKind(row)
    })
  }

  /** Ensure the cursor row exists in the current DOM (called after renders). */
  refreshCursor(): void {
    const row = this.currentRow()
    if (row !== null) this.dom.paintCursor(row)
  }

  private scrollCursor(block: 'center' | 'start' | 'end'): void {
    const row = this.currentRow()
    if (row !== null) this.dom.scrollRowIntoView(row, block)
  }

  /** Scroll and move the vim message cursor with the viewport. */
  private scrollHalf(direction: 1 | -1): void {
    const row = this.dom.scrollHalf(direction, this.currentRow())
    if (row === null) return
    const rows = this.dom.conversationRows()
    const index = rows.indexOf(row)
    if (index >= 0) this.placeCursor(rows, index, false)
  }

  // ── actions ──────────────────────────────────────────────────────────────

  private toggleDisclosure(direction: 'expand' | 'collapse'): void {
    const row = this.currentRow()
    if (row === null) return
    const control = this.dom.disclosureControl(row)
    if (control === null) return
    const expanded = control.getAttribute('aria-expanded') === 'true'
    if ((direction === 'expand' && expanded) || (direction === 'collapse' && !expanded)) return
    control.click()
  }

  private focusComposer(kind: ComposerFocusKind): void {
    const textarea = this.dom.composerTextarea()
    if (textarea === null || textarea.readOnly) return
    const draft = textarea.value
    const remembered = this.composerMemory.caret
    let caret = draft.length
    switch (kind) {
      case 'insert': caret = Math.min(remembered, draft.length); break
      case 'append': caret = Math.min(remembered + 1, draft.length); break
      case 'insert-start': caret = 0; break
      case 'append-end': caret = draft.length; break
      case 'newline': {
        const withNewline = draft.endsWith('\n') ? draft : `${draft}\n`
        if (withNewline !== draft) this.dom.setComposerDraft(textarea, withNewline, withNewline.length)
        caret = withNewline.length
        break
      }
    }
    this.composerMemory.caret = caret
    textarea.focus()
    textarea.setSelectionRange(caret, caret)
    this.setMode('insert')
  }

  private copyRow(): void {
    const row = this.currentRow()
    if (row === null) return
    
    // If already in tag mode, this shouldn't happen (router intercepts)
    if (this.state.getSnapshot().copyTagsActive) return
    
    // Find blocks and show labels
    const blocks = findCopyableBlocks(row)
    if (blocks.length === 0) {
      // No blocks found, fallback to copying whole row
      const text = copyableRowText(row)
      if (text !== '') {
        void navigator.clipboard?.writeText(text).catch(() => {})
        this.setMessage(this.deps.t('command.copied'))
      }
      return
    }
    
    // Always show tags (even for single block) to let user confirm
    this.showCopyTags(blocks)
  }

  /** Show copy-tag labels on blocks within the current row. */
  private showCopyTags(blocks: HTMLElement[]): void {
    this.clearCopyTags()
    this.copyTagLabels.clear()
    
    const labels = 'abcdefghijklmnopqrstuvwxyz'.split('')
    blocks.forEach((block, i) => {
      const label = labels[i]
      if (label === undefined) return
      this.copyTagLabels.set(label, block)
      
      // Create overlay label
      const overlay = document.createElement('div')
      overlay.className = 'vim-copy-tag-overlay'
      overlay.textContent = label.toUpperCase()
      overlay.setAttribute('data-vim-copy-tag', label)
      
      // Position relative to the block - place at the top-left corner
      const rect = block.getBoundingClientRect()
      overlay.style.cssText = `
        position: fixed;
        left: ${rect.left - 2}px;
        top: ${rect.top - 2}px;
        z-index: 10000;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 20px;
        height: 20px;
        padding: 0 4px;
        border-radius: 4px;
        font: 600 11px/1 -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        color: #fff;
        background: rgba(99, 102, 241, 0.9);
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.3);
        pointer-events: none;
        user-select: none;
      `
      
      document.body.appendChild(overlay)
      this.copyTagOverlays.push(overlay)
    })
    
    this.state.update((draft) => {
      draft.copyTagsActive = true
    })
    this.setMessage('Press a letter to copy, Esc to cancel')
  }

  /** Clear all copy-tag labels. */
  private clearCopyTags(): void {
    for (const overlay of this.copyTagOverlays) {
      overlay.remove()
    }
    this.copyTagOverlays = []
    this.copyTagLabels.clear()
    this.state.update((draft) => {
      draft.copyTagsActive = false
    })
  }

  /** Handle a keypress while in copy-tag mode. */
  handleCopyTagKey(key: string): boolean {
    if (!this.state.getSnapshot().copyTagsActive) return false
    
    const label = key.toLowerCase()
    const block = this.copyTagLabels.get(label)
    if (block !== undefined) {
      const text = (block.textContent ?? '').trim()
      this.clearCopyTags()
      if (text !== '') {
        void navigator.clipboard?.writeText(text).catch(() => {})
        this.setMessage(this.deps.t('command.copied'))
      }
      return true
    }
    
    // Invalid key or Escape
    this.clearCopyTags()
    return true
  }


  private rowEnter(): void {
    const row = this.currentRow()
    if (row === null) {
      this.setMessage(this.deps.t('command.noop'))
      return
    }
    if (this.dom.rowKind(row) === 'tool') {
      // Toggle the disclosure (both directions collapse to a toggle).
      const control = this.dom.disclosureControl(row)
      if (control !== null) control.click()
      return
    }
    this.copyRow()
  }

  private toggleSidebar(): void {
    this.deps.layout.toggleSidebar()
  }

  private toggleDetails(): void {
    if (this.dom.detailsCollapsed()) this.deps.layout.openDetails()
    else this.deps.layout.closeDetails()
  }

  private gotoConversation(): void {
    const active = document.activeElement
    if (active instanceof HTMLElement && active !== document.body && !this.dom.editableFocused()) active.blur()
    const row = this.currentRow()
    if (row !== null) this.dom.scrollRowIntoView(row, 'nearest')
  }

  // ── panel focus (Ctrl+h/l) ────────────────────────────────────────────────

  /** Panel order for h/l movement; a null focus sits at the conversation position. */
  private static readonly PANEL_ORDER: readonly PanelFocus[] = ['sessions', 'conversation', 'details']

  /** Move the keyboard focus between panels (1 = right, -1 = left); stops at edges. */
  panelFocusMove(direction: 1 | -1): void {
    const current = this.state.getSnapshot().panelFocus
    if (current === null) {
      // Enter panel mode from the conversation position: h → sessions, l → details.
      this.panelEnter(direction === -1 ? 'sessions' : 'details')
      return
    }
    const index = VimEngine.PANEL_ORDER.indexOf(current)
    if (index === -1) return
    const next = VimEngine.PANEL_ORDER[index + direction]
    if (next !== undefined) this.panelEnter(next)
  }

  /** Focus `panel`: paint the ring, seed the session-tree cursor when entering sessions. */
  private panelEnter(panel: PanelFocus): void {
    this.dom.paintPanelFocus(panel)
    this.state.update((draft) => {
      draft.panelFocus = panel
      draft.panelCursor = -1
    })
    if (panel === 'sessions') {
      // A collapsed sidebar renders a rail instead of the session tree: open
      // it first, then seed the cursor once the tree is mounted (double rAF
      // clears the React render; a missing tree just leaves j/k to seed).
      if (this.dom.sidebarCollapsed()) {
        this.deps.layout.toggleSidebar()
        requestAnimationFrame(() => requestAnimationFrame(() => this.panelCursorSeed()))
      } else {
        this.panelCursorSeed()
      }
    }
  }

  /** Seed the panel cursor on the current session's row (first row when absent). */
  private panelCursorSeed(): void {
    const rows = this.dom.sessionTreeRows()
    if (rows.length === 0) return
    this.panelCursorPlace(rows, this.dom.sessionTreeCurrentIndex(rows))
  }

  /** Move the session-tree cursor (j/k). */
  panelCursorMove(direction: 1 | -1): void {
    if (this.state.getSnapshot().panelFocus !== 'sessions') return
    const rows = this.dom.sessionTreeRows()
    if (rows.length === 0) return
    const current = this.state.getSnapshot().panelCursor
    const index = current < 0
      ? (direction === 1 ? 0 : rows.length - 1)
      : Math.max(0, Math.min(rows.length - 1, current + direction))
    this.panelCursorPlace(rows, index)
  }

  /** Activate the cursor row: open a session, or toggle a workspace group. */
  panelActivate(): void {
    if (this.state.getSnapshot().panelFocus !== 'sessions') return
    const rows = this.dom.sessionTreeRows()
    const index = this.state.getSnapshot().panelCursor
    const row = rows[Math.max(0, Math.min(rows.length - 1, index))]
    if (row === undefined) return
    if (this.dom.isSessionGroupRow(row)) {
      // React re-renders the tree; re-paint the cursor row next frame.
      row.click()
      requestAnimationFrame(() => this.panelCursorRefresh())
    } else {
      // Opens the session through the row's own onClick.
      row.click()
      // Focus returns to the conversation panel (decision Q3=A).
      this.panelExit()
    }
  }

  /** Re-paint the cursor row after the tree re-rendered (group collapse/expand). */
  private panelCursorRefresh(): void {
    if (this.state.getSnapshot().panelFocus !== 'sessions') return
    const rows = this.dom.sessionTreeRows()
    if (rows.length === 0) return
    const index = Math.max(0, Math.min(rows.length - 1, this.state.getSnapshot().panelCursor))
    this.panelCursorPlace(rows, index)
  }

  /** Place the panel cursor on `rows[index]` (clamped). */
  private panelCursorPlace(rows: HTMLElement[], index: number): void {
    const row = rows[Math.max(0, Math.min(rows.length - 1, index))]
    if (row === undefined) return
    this.dom.paintPanelCursor(row)
    this.dom.scrollRowIntoView(row, 'nearest')
    this.state.update((draft) => { draft.panelCursor = index })
  }

  /** Exit panel mode: clear the ring and cursor, back to normal navigation. */
  panelExit(): void {
    if (this.state.getSnapshot().panelFocus === null) return
    this.dom.paintPanelFocus(null)
    this.dom.paintPanelCursor(null)
    this.state.update((draft) => {
      draft.panelFocus = null
      draft.panelCursor = -1
    })
  }

  private handleEscape(): void {
    // The keymap dialog owns Escape while it is open.
    if (this.keymapOpen) {
      this.setKeymapOpen(false)
      return
    }
    // Copy-tag mode: cancel and clear labels
    if (this.state.getSnapshot().copyTagsActive) {
      this.clearCopyTags()
      return
    }
    const mode = this.mode
    if (mode === 'insert') {
      this.exitInsert()
      return
    }
    if (mode === 'command') {
      this.cancelCommand()
      return
    }
    const active = document.activeElement
    if (active instanceof HTMLElement && active !== document.body) active.blur()
  }

  // ── settings / commands ──────────────────────────────────────────────────

  private adoptSettings(): void {
    const section = this.deps.settings.getSnapshot().value
    if (section === undefined) return
    this.overrides = section.keymap ?? {}
    this.mergedKeymap = mergeKeymap(DEFAULT_KEYMAP, this.overrides)
    this.state.update((draft) => {
      draft.enabled = section.enabled
      draft.indicator = section.indicator
      draft.keymap = this.mergedKeymap
    })
  }

  /** Execute one command line (`:...` body); feedback via the status message. */
  private executeCommand(line: string): void {
    const t = this.deps.t
    const [head, ...rest] = line.split(/\s+/)
    switch (head) {
      case 'side':
        this.deps.layout.toggleSidebar()
        break
      case 'details':
        this.toggleDetails()
        break
      case 'theme': {
        const theme = rest[0]
        if (theme === undefined) {
          this.setMessage(t('command.helpBody'))
          break
        }
        try {
          this.deps.theme.setTheme(theme)
          this.setMessage(t('command.themeApplied', { theme }))
        } catch {
          this.setMessage(t('command.themeUnknown', { theme }))
        }
        break
      }
      case 'vim': {
        const mode = rest[0]
        if (mode === 'on') {
          this.setEnabled(true)
          this.setMessage(t('command.vimOn'))
        } else if (mode === 'off') {
          this.setEnabled(false)
          this.setMessage(t('command.vimOff'))
        } else {
          this.setMessage(t('command.helpBody'))
        }
        break
      }
      case 'help':
      case 'h':
        this.setMessage(t('command.helpBody'))
        break
      case 'q':
      case 'quit':
        // V1: no close semantics; report the key help instead of failing.
        this.setMessage(t('command.helpBody'))
        break
      default:
        this.setMessage(t('command.unknown', { command: head }))
    }
  }
}

/**
 * Extract message content without copying the row's action chrome. Code
 * blocks are a special case: their rendered `<pre>` text is the source users
 * want, not the surrounding assistant prose or the language/copy banner.
 */
function copyableRowText(row: HTMLElement): string {
  const codeBlocks = Array.from(row.querySelectorAll<HTMLElement>('.md-code-block pre'))
  if (codeBlocks.length > 0) {
    return codeBlocks.map(block => block.textContent ?? '').join('\n\n').trim()
  }

  // Prefer the message content element over the full row text to avoid
  // copying titles, headers, or other chrome that surrounds the prose.
  const messageContent = row.querySelector<HTMLElement>('.message-content, .message-body')
  if (messageContent !== null) {
    return (messageContent.textContent ?? '').replace(/\s*\n\s*\n\s*$/, '').trim()
  }

  const content = row.cloneNode(true)
  if (!(content instanceof HTMLElement)) return ''
  for (const chrome of content.querySelectorAll('button, [data-time-hover-root]')) chrome.remove()
  return (content.textContent ?? '').replace(/\s*\n\s*\n\s*$/, '').trim()
}

/**
 * Find distinct copyable blocks within a message row.
 * Returns code blocks, paragraphs, list items, and other meaningful content blocks.
 */
function findCopyableBlocks(row: HTMLElement): HTMLElement[] {
  // Look for message content container (prefer .message-content/.message-body, fallback to row)
  const messageContent = row.querySelector<HTMLElement>('.message-content, .message-body') ?? row

  // Find all distinct content blocks within the message
  const blocks: HTMLElement[] = []

  // Find direct children that are block elements
  const blockTags = new Set(['DIV', 'P', 'LI', 'BLOCKQUOTE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'TABLE', 'PRE'])
  for (const child of Array.from(messageContent.children)) {
    if (!(child instanceof HTMLElement) || !blockTags.has(child.tagName)) continue
    // For code block containers, prefer the inner <pre> (the actual source)
    if (child.classList.contains('md-code-block')) {
      const pre = child.querySelector<HTMLElement>('pre')
      if (pre !== null) {
        blocks.push(pre)
        continue
      }
    }
    blocks.push(child)
  }

  // If no top-level blocks found, use the content root itself
  if (blocks.length === 0) {
    return [messageContent]
  }

  return blocks
}

export type { VimSettings }
