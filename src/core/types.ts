/**
 * Framework-agnostic types shared by every vim-core module. The adapter layers
 * translate their host services into these interfaces; nothing in this
 * directory may import a host package.
 */

import type { VimKeymap } from './keymap.ts'

/** Settings namespace owned by the vim plugin. */
export const VIM_SETTINGS_NAMESPACE = 'ui-vim'

/** Field carrying the plugin master switch. */
export const VIM_ENABLED_FIELD = 'enabled'

/** Field carrying the mode-indicator visibility switch. */
export const VIM_INDICATOR_FIELD = 'indicator'

/** Field carrying per-mode sequence→action overrides. */
export const VIM_KEYMAP_FIELD = 'keymap'

/**
 * Durable vim preferences. Keymap overrides are `mode → key sequence → action
 * id`; an empty sequence value removes the built-in binding for that sequence.
 */
export interface VimSettings {
  /** Master switch: when false the plugin ignores all keys. */
  enabled: boolean
  /** Show the mode indicator pill in the shell overlay. */
  indicator: boolean
  /** Per-mode sequence→action overrides. */
  keymap: Record<string, Record<string, string | undefined>>
}

/** The three modal states the keyboard engine lives in. */
export type VimMode = 'normal' | 'insert' | 'command'

/** Panel the keyboard focus can sit on (Ctrl+h/l moves between them). */
export type PanelFocus = 'sessions' | 'conversation' | 'details'

/** Everything the indicator and tests read off the engine. */
export interface VimState {
  /** Current modal state. */
  mode: VimMode
  /** Master switch (mirrors the durable settings section). */
  enabled: boolean
  /** Mode-indicator visibility (mirrors the durable settings section). */
  indicator: boolean
  /** The vim cursor row key (data-chat-anchor-key), null before any row is seen. */
  cursorKey: string | null
  /** The vim cursor row kind (data-chat-flow-kind). */
  cursorKind: string | null
  /** Live command-line buffer (valid while mode === 'command'). */
  command: string
  /** Transient status line (help text, command feedback); null when empty. */
  message: string | null
  /** Whether the keymap editor dialog is open. */
  keymapOpen: boolean
  /** The merged keymap (defaults + user overrides) the dialog renders. */
  keymap: VimKeymap
  /** Focused panel (null = normal message navigation). */
  panelFocus: PanelFocus | null
  /** Index of the highlighted session-tree row (-1 = none). */
  panelCursor: number
  /** Whether copy-tag selection mode is active (first y pressed). */
  copyTagsActive: boolean
}

/** How a composer focus gesture places the caret. */
export type ComposerFocusKind = 'insert' | 'append' | 'insert-start' | 'append-end' | 'newline'

/** Layout service subset the engine drives. */
export interface VimLayout {
  toggleSidebar(): void
  openDetails(): void
  closeDetails(): void
}

/** Theme service subset the engine drives. */
export interface VimTheme {
  setTheme(theme: string): void
}

/** Translate function seat (already bound to the host locale namespace). */
export type VimTranslate = (key: string, params?: Record<string, unknown>) => string

/** Durable settings scope subset the engine reads and writes. */
export interface VimSettingsScope {
  getSnapshot(): { value?: VimSettings }
  subscribe(listener: () => void): () => void
  set(field: keyof VimSettings & string, value: unknown): void | Promise<void>
}

/** External services the engine drives. */
export interface VimDeps {
  /** Panel transitions (sidebar/details). */
  layout: VimLayout
  /** Theme preference writes for `:theme`. */
  theme: VimTheme
  /** Translate bound to the conversation namespace (message action aria labels). */
  tConversation: VimTranslate
  /** Translate bound to the vim namespace (indicator + command feedback). */
  t: VimTranslate
  /** Durable settings scope (enabled/indicator/keymap). */
  settings: VimSettingsScope
  /** DOM adapter; defaults to the DeepSeek Harness selectors when omitted. */
  dom?: VimDom
  /** Host hook fired when the `keymap-editor` action opens the editor
   *  (hosts bring the editor surface into view). */
  onKeymapEditorOpen?: () => void
}

/** DOM access surface used by the engine. */
export interface VimDom {
  chatFlow(): HTMLElement | null
  conversationRows(): HTMLElement[]
  conversationScrollport(): HTMLElement | null
  composerTextarea(): HTMLTextAreaElement | null
  sidebarCollapsed(): boolean
  detailsCollapsed(): boolean
  editableFocused(): boolean
  isEditable(target: HTMLElement): boolean
  rowKey(row: HTMLElement): string | null
  rowKind(row: HTMLElement): string | null
  rowByKey(rows: HTMLElement[], key: string | null, fallbackIndex: number): HTMLElement | null
  paintCursor(row: HTMLElement | null): void
  scrollRowIntoView(row: HTMLElement, block: ScrollLogicalPosition): void
  /** Scroll half a page and return the message that should become selected. */
  scrollHalf(direction: 1 | -1, currentRow: HTMLElement | null): HTMLElement | null
  /** Mark/unmark the composer as the active insert-mode input. */
  paintComposerFocus(focused: boolean): void
  /** Session-tree rows in document order (group headers + session leaves). */
  sessionTreeRows(): HTMLElement[]
  /** Index of the current session's row in `rows` (first row when absent). */
  sessionTreeCurrentIndex(rows: HTMLElement[]): number
  /** True when the row is a workspace group header (Enter collapses/expands). */
  isSessionGroupRow(row: HTMLElement): boolean
  /** Mark/unmark the panel-cursor row (highlight comes from plugin CSS). */
  paintPanelCursor(row: HTMLElement | null): void
  /** The frame column element of a panel (border-highlight target). */
  panelColumn(panel: PanelFocus): HTMLElement | null
  /** Mark/unmark the focused panel column. */
  paintPanelFocus(panel: PanelFocus | null): void
  disclosureControl(row: HTMLElement): HTMLElement | null
  setComposerDraft(textarea: HTMLTextAreaElement, value: string, caret: number): void
}
