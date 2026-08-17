/**
 * Keymap model: mode → space-joined key sequence → action id. Sequences use
 * canonical key tokens ('j', 'g g', 'z z', 'Ctrl+d', 'Enter', 'Esc'); the
 * router normalizes raw KeyboardEvents to the same tokens.
 */

import type { VimMode } from './types.ts'

/** Sequence-wait timeout for multi-key bindings (gg/zz/gs/y y). */
export const SEQUENCE_TIMEOUT_MS = 900

/** Every action the keyboard can dispatch. */
export type VimActionId =
  // cursor motions
  | 'cursor-down'
  | 'cursor-up'
  | 'cursor-first'
  | 'cursor-last'
  // tool disclosure
  | 'fold'
  | 'unfold'
  // scrolling
  | 'scroll-half-down'
  | 'scroll-half-up'
  | 'scroll-cursor-center'
  | 'scroll-cursor-top'
  | 'scroll-cursor-bottom'
  // composer focus
  | 'focus-insert'
  | 'focus-append'
  | 'focus-insert-start'
  | 'focus-append-end'
  | 'focus-newline'
  // row actions
  | 'copy-row'
  | 'row-enter'
  // layout
  | 'toggle-sidebar'
  | 'toggle-details'
  | 'goto-conversation'
  // modes / control
  | 'command-line'
  | 'escape'
  | 'toggle-enabled'
  // keymap editor
  | 'keymap-editor'

/** One mode's bindings: sequence token string → action. */
export type VimModeKeymap = Record<string, VimActionId>

/** The full keymap: per-mode bindings. */
export type VimKeymap = Record<VimMode, VimModeKeymap>

/** User keymap overrides: mode → sequence → action id ('' removes a binding). */
export type VimKeymapOverrides = Record<string, Record<string, string | undefined>>

/** Built-in bindings; user overrides (settings `keymap`) deep-merge on top. */
export const DEFAULT_KEYMAP: VimKeymap = {
  normal: {
    // cursor motions
    'j': 'cursor-down',
    'k': 'cursor-up',
    'g g': 'cursor-first',
    'G': 'cursor-last',
    // tool disclosure
    'h': 'fold',
    'l': 'unfold',
    // scrolling
    'Ctrl+d': 'scroll-half-down',
    'Ctrl+u': 'scroll-half-up',
    'z z': 'scroll-cursor-center',
    'z t': 'scroll-cursor-top',
    'z b': 'scroll-cursor-bottom',
    // composer focus
    'i': 'focus-insert',
    'a': 'focus-append',
    'I': 'focus-insert-start',
    'A': 'focus-append-end',
    'o': 'focus-newline',
    'O': 'focus-newline',
    // row actions
    'y y': 'copy-row',
    'Enter': 'row-enter',
    // layout
    'Ctrl+1': 'toggle-sidebar',
    'Ctrl+2': 'toggle-details',
    'g s': 'toggle-sidebar',
    'g d': 'toggle-details',
    'g c': 'goto-conversation',
    // modes / control
    ':': 'command-line',
    'Esc': 'escape',
    'Ctrl+[': 'escape',
    // keymap editor
    'g ?': 'keymap-editor',
  },
  insert: {
    'Esc': 'escape',
    'Ctrl+[': 'escape',
  },
  command: {},
}

/**
 * Deep-merge user overrides over the built-in keymap. A sequence mapped to an
 * empty string removes the built-in binding; any other string replaces it.
 * @param base - built-in keymap.
 * @param overrides - per-mode sequence→action overrides from settings.
 * @returns the merged keymap (never mutates either input).
 */
export function mergeKeymap(base: VimKeymap, overrides: Record<string, Record<string, string | undefined>>): VimKeymap {
  const merged: VimKeymap = { normal: {}, insert: {}, command: {} }
  for (const mode of Object.keys(base) as VimMode[]) {
    const entries = new Map<string, VimActionId>(Object.entries(base[mode]))
    const layer = overrides[mode]
    if (layer !== undefined && typeof layer === 'object' && layer !== null) {
      for (const [sequence, action] of Object.entries(layer)) {
        if (action === undefined || action === null || action === '') entries.delete(sequence)
        else entries.set(sequence, action as VimActionId)
      }
    }
    merged[mode] = Object.fromEntries(entries)
  }
  return merged
}

/** Collect the registered Ctrl+<key> tokens so the router can exempt browser/system combos. */
export function ctrlTokensOf(keymap: VimKeymap): ReadonlySet<string> {
  const tokens = new Set<string>()
  for (const mode of Object.values(keymap)) {
    for (const sequence of Object.keys(mode)) {
      for (const token of sequence.split(' ')) {
        if (token.startsWith('Ctrl+')) tokens.add(token)
      }
    }
  }
  return tokens
}
