/**
 * DOM access over a host shell's stable data-* hooks. The vim plugin never
 * touches React internals: it reads the rendered tree the same way the host
 * shell does. Selectors are injectable so non-DeepSeek-Harness hosts can supply
 * their own contract.
 */

import type { PanelFocus, VimDom } from './types.ts'

/** Selector contract used by {@link createVimDom}. */
export interface VimDomConfig {
  /** The conversation message column; null outside an active conversation. */
  readonly chatFlowSelector: string
  /** Top-level conversation rows carry this attribute. */
  readonly rowAnchorAttribute: string
  /** Row kind attribute (`user` / `assistant` / `tool`). */
  readonly rowFlowKindAttribute: string
  /** The conversation scrollport. */
  readonly conversationScrollSelector: string
  /** Composer textarea selectors, tried in document order. */
  readonly composerTextareaSelectors: readonly string[]
  /** True when the sidebar column is collapsed (host frame attribute). */
  readonly sidebarCollapsedSelector: string
  /** True when the details column is closed (host frame attribute). */
  readonly detailsCollapsedSelector: string
  /** Editable surfaces that switch the engine into insert mode. */
  readonly editableSelector: string
  /** Session-tree rows live under this role inside the sessions panel column. */
  readonly sessionTreeSelector: string
  /** The frame overlay layer; its parent element is the three-column frame. */
  readonly panelOverlaySelector: string
}

/** The DeepSeek Harness web shell's data-* hooks. */
export const DSH_VIM_DOM_CONFIG: VimDomConfig = {
  chatFlowSelector: '[data-chat-flow]',
  rowAnchorAttribute: 'data-chat-anchor-key',
  rowFlowKindAttribute: 'data-chat-flow-kind',
  conversationScrollSelector: '[data-conversation-scroll]',
  composerTextareaSelectors: ['[data-composer-card] textarea', '[data-input-scroll] textarea'],
  sidebarCollapsedSelector: '[data-sidebar-collapsed]',
  detailsCollapsedSelector: '[data-details-collapsed]',
  editableSelector: 'textarea, input, [contenteditable="true"], [role="textbox"]',
  sessionTreeSelector: '[role="tree"]',
  panelOverlaySelector: '[data-shell-overlay]',
}

/** Build a DOM adapter from a selector contract. */
export function createVimDom(config: VimDomConfig = DSH_VIM_DOM_CONFIG): VimDom {
  /** The conversation message column; null outside an active conversation. */
  function chatFlow(): HTMLElement | null {
    return document.querySelector<HTMLElement>(config.chatFlowSelector)
  }

  /**
   * Top-level conversation rows in document order. Sub-call rows nested inside
   * a tool row also carry the anchor attribute; the cursor stays on the
   * outermost seats so h/l always reach a tool row's own disclosure.
   */
  function conversationRows(): HTMLElement[] {
    const flow = chatFlow()
    if (flow === null) return []
    const seats = flow.querySelectorAll<HTMLElement>(`[${config.rowAnchorAttribute}]`)
    const rows: HTMLElement[] = []
    for (const seat of seats) {
      const ancestor = seat.parentElement?.closest<HTMLElement>(`[${config.rowAnchorAttribute}]`)
      if (ancestor === null || ancestor === undefined || ancestor === seat) rows.push(seat)
    }
    return rows
  }

  /** The conversation scrollport (null in the no-session hero). */
  function conversationScrollport(): HTMLElement | null {
    return document.querySelector<HTMLElement>(config.conversationScrollSelector)
  }

  /** The composer textarea (read-only in the hero state; still focusable). */
  function composerTextarea(): HTMLTextAreaElement | null {
    for (const selector of config.composerTextareaSelectors) {
      const textarea = document.querySelector<HTMLTextAreaElement>(selector)
      if (textarea !== null) return textarea
    }
    return null
  }

  /** True when the sidebar column is collapsed. */
  function sidebarCollapsed(): boolean {
    return document.querySelector(config.sidebarCollapsedSelector) !== null
  }

  /** True when the details column is closed. */
  function detailsCollapsed(): boolean {
    return document.querySelector(config.detailsCollapsedSelector) !== null
  }

  /** Read the stable anchor key from a row. */
  function rowKey(row: HTMLElement): string | null {
    return row.getAttribute(config.rowAnchorAttribute)
  }

  /** Read the flow kind from a row. */
  function rowKind(row: HTMLElement): string | null {
    return row.getAttribute(config.rowFlowKindAttribute)
  }

  /** True when an element is an editable surface. */
  function isEditable(target: HTMLElement): boolean {
    return target.matches(config.editableSelector)
  }

  /** True when keyboard focus sits in an editable surface. */
  function editableFocused(): boolean {
    const el = document.activeElement
    if (el === null || el === document.body) return false
    if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) return !el.readOnly
    if (el instanceof HTMLElement && el.isContentEditable) return true
    return el.getAttribute('role') === 'textbox'
  }

  /**
   * Resolve a row by its stable anchor key; falls back to `fallbackIndex` when
   * the row left the DOM (streaming, paging, view switch).
   */
  function rowByKey(rows: HTMLElement[], key: string | null, fallbackIndex: number): HTMLElement | null {
    if (key !== null) {
      for (const row of rows) {
        if (row.getAttribute(config.rowAnchorAttribute) === key) return row
      }
    }
    if (rows.length === 0) return null
    return rows[Math.max(0, Math.min(rows.length - 1, fallbackIndex))] ?? null
  }

  /** Mark/unmark the vim cursor row (outline comes from the plugin's CSS). */
  function paintCursor(row: HTMLElement | null): void {
    for (const old of document.querySelectorAll<HTMLElement>('[data-vim-cursor]')) {
      delete old.dataset.vimCursor
    }
    if (row !== null) row.dataset.vimCursor = ''
  }

  /** Bring a row into the viewport using the conversation scrollport geometry. */
  function scrollRowIntoView(row: HTMLElement, block: ScrollLogicalPosition): void {
    // jsdom has no layout engine: guard so unit specs (and pre-layout renders)
    // never throw on the native call.
    if (typeof row.scrollIntoView === 'function') row.scrollIntoView({ block, inline: 'nearest', behavior: 'auto' })
  }

  /** Find the disclosure control inside a row, when the row is expandable. */
  function disclosureControl(row: HTMLElement): HTMLElement | null {
    const expanded = row.querySelector<HTMLElement>('[aria-expanded="true"], [aria-expanded="false"]')
    return expanded
  }

  /** Half-page scroll and select the message nearest the new viewport center. */
  function scrollHalf(direction: 1 | -1, currentRow: HTMLElement | null): HTMLElement | null {
    const port = conversationScrollport()
    const scroller = port ?? document.scrollingElement ?? document.documentElement
    scroller.scrollTop += direction * (scroller.clientHeight / 2)

    const rows = conversationRows()
    if (rows.length === 0) return null
    const currentIndex = currentRow === null ? (direction === 1 ? -1 : rows.length) : rows.indexOf(currentRow)
    const portRect = port?.getBoundingClientRect()
    const portHeight = port?.clientHeight ?? scroller.clientHeight
    const hasGeometry = portHeight > 0 || rows.some(row => row.getBoundingClientRect().height > 0)
    const viewportCenter = portRect === undefined
      ? scroller.scrollTop + portHeight / 2
      : portRect.top + portHeight / 2
    let candidate: HTMLElement | null = null
    let bestDistance = Number.POSITIVE_INFINITY
    for (const row of rows) {
      const rect = row.getBoundingClientRect()
      const rowCenter = rect.top + rect.height / 2
      if ((direction === 1 && rows.indexOf(row) <= currentIndex) || (direction === -1 && rows.indexOf(row) >= currentIndex)) continue
      if (!hasGeometry) continue
      const distance = Math.abs(rowCenter - viewportCenter)
      if (distance < bestDistance) {
        bestDistance = distance
        candidate = row
      }
    }
    // jsdom and pre-layout renders have zero geometry. Keep the action useful
    // there by moving a half-list (at least one row) in the requested direction.
    if (candidate === null) {
      const step = Math.max(1, Math.floor(rows.length / 2))
      const index = Math.max(0, Math.min(rows.length - 1, currentIndex + direction * step))
      candidate = rows[index] ?? null
    }
    return candidate
  }

  /** Mark/unmark the composer (the card is the visible focus ring target). */
  function paintComposerFocus(focused: boolean): void {
    for (const old of document.querySelectorAll<HTMLElement>('[data-vim-composer-focus]')) {
      delete old.dataset.vimComposerFocus
    }
    if (focused) {
      const active = document.activeElement
      if (active instanceof HTMLElement) {
        active.closest<HTMLElement>('[data-composer-card]')?.setAttribute('data-vim-composer-focus', '')
      }
    }
  }

  /** The three-column frame (sidebar | conversation | details) that hosts the overlay layer. */
  function frame(): HTMLElement | null {
    return document.querySelector<HTMLElement>(config.panelOverlaySelector)?.parentElement ?? null
  }

  /** The frame column element for a panel; children order is sidebar, center, details. */
  function panelColumn(panel: PanelFocus): HTMLElement | null {
    const host = frame()
    if (host === null) return null
    const index = panel === 'sessions' ? 0 : panel === 'conversation' ? 1 : 2
    const col = host.children[index]
    return col instanceof HTMLElement ? col : null
  }

  /** Mark/unmark the focused panel column (ring comes from plugin CSS). */
  function paintPanelFocus(panel: PanelFocus | null): void {
    for (const col of document.querySelectorAll<HTMLElement>('[data-vim-panel-focus]')) {
      delete col.dataset.vimPanelFocus
    }
    if (panel !== null) {
      const col = panelColumn(panel)
      if (col !== null) col.dataset.vimPanelFocus = panel
    }
  }

  /** Session-tree rows in document order, scoped to the sessions panel column. */
  function sessionTreeRows(): HTMLElement[] {
    const col = panelColumn('sessions')
    if (col === null) return []
    return Array.from(col.querySelectorAll<HTMLElement>(`${config.sessionTreeSelector} [role="treeitem"]`))
  }

  /** Index of the current session's row (aria-selected); first row when absent. */
  function sessionTreeCurrentIndex(rows: HTMLElement[]): number {
    for (let i = 0; i < rows.length; i++) {
      if (rows[i]?.getAttribute('aria-selected') === 'true') return i
    }
    return 0
  }

  /** True when the row is a workspace group header (collapsible). */
  function isSessionGroupRow(row: HTMLElement): boolean {
    return row.hasAttribute('aria-expanded')
  }

  /** Mark/unmark the panel-cursor row. */
  function paintPanelCursor(row: HTMLElement | null): void {
    for (const old of document.querySelectorAll<HTMLElement>('[data-vim-panel-selected]')) {
      delete old.dataset.vimPanelSelected
    }
    if (row !== null) row.dataset.vimPanelSelected = ''
  }

  /** Write a draft value into the controlled composer textarea (React-compatible). */
  function setComposerDraft(textarea: HTMLTextAreaElement, value: string, caret: number): void {
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set
    if (setter !== undefined) setter.call(textarea, value)
    textarea.setSelectionRange(caret, caret)
    textarea.dispatchEvent(new Event('input', { bubbles: true }))
  }

  return {
    chatFlow,
    conversationRows,
    conversationScrollport,
    composerTextarea,
    sidebarCollapsed,
    detailsCollapsed,
    editableFocused,
    isEditable,
    rowKey,
    rowKind,
    rowByKey,
    paintCursor,
    scrollRowIntoView,
    scrollHalf,
    paintComposerFocus,
    sessionTreeRows,
    sessionTreeCurrentIndex,
    isSessionGroupRow,
    paintPanelCursor,
    panelColumn,
    paintPanelFocus,
    disclosureControl,
    setComposerDraft,
  }
}
