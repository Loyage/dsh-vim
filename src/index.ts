/**
 * dsh-vim core: framework-agnostic vim keyboard engine.
 *
 * The DeepSeek Harness adapter lives under `src/adapter-deepseek-harness` and
 * is intentionally not re-exported from this entrypoint so the core can be
 * built and tested without installing `@deepseek-ai/*` packages.
 */

export { createVimDom, DSH_VIM_DOM_CONFIG, type VimDomConfig } from './core/dom.ts'
export { VimEngine } from './core/engine.ts'
export { ctrlTokensOf, DEFAULT_KEYMAP, mergeKeymap, SEQUENCE_TIMEOUT_MS, type VimActionId, type VimKeymap, type VimModeKeymap } from './core/keymap.ts'
export { tokenOf, VimKeyboard } from './core/router.ts'
export { createVimStateStore, INITIAL_VIM_STATE, type SnapshotStore, type VimStateStore } from './core/state.ts'
export {
  VIM_ENABLED_FIELD,
  VIM_INDICATOR_FIELD,
  VIM_KEYMAP_FIELD,
  VIM_SETTINGS_NAMESPACE,
  type ComposerFocusKind,
  type VimDeps,
  type VimDom,
  type VimLayout,
  type VimMode,
  type VimSettings,
  type VimSettingsScope,
  type VimState,
  type VimTheme,
  type VimTranslate,
} from './core/types.ts'
