/**
 * Vim engine state: the mode machine's publishable snapshot. The indicator
 * subscribes through a selector hook; the router writes through the engine.
 *
 * This is a tiny `useSyncExternalStore`-compatible store so the core does not
 * depend on the DeepSeek Harness runtime.
 */

import type { VimState } from './types.ts'
import { DEFAULT_KEYMAP } from './keymap.ts'

/** A minimal external store; compatible with React's `useSyncExternalStore`. */
export interface SnapshotStore<T> {
  getSnapshot(): T
  subscribe(listener: () => void): () => void
  update(mutate: (draft: T) => void): void
}

/** Stable initial state; also the reset target. */
export const INITIAL_VIM_STATE: VimState = {
  mode: 'normal',
  enabled: true,
  indicator: true,
  cursorKey: null,
  cursorKind: null,
  command: '',
  message: null,
  keymapOpen: false,
  keymap: DEFAULT_KEYMAP,
  panelFocus: null,
  panelCursor: -1,
  copyTagsActive: false,
}

/** The engine's publishable snapshot store. */
export type VimStateStore = SnapshotStore<VimState>

/**
 * Fresh store per engine instance so HMR re-materialization starts clean.
 * `VimState` is flat, so a shallow clone is a sufficient draft.
 */
export function createVimStateStore(): VimStateStore {
  let snapshot: VimState = { ...INITIAL_VIM_STATE }
  const listeners = new Set<() => void>()

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    update(mutate) {
      const draft: VimState = { ...snapshot }
      mutate(draft)
      snapshot = draft
      for (const listener of listeners) listener()
    },
  }
}
