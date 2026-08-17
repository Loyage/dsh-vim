/**
 * Keymap editing helpers: pure functions the keymap dialog uses to turn user
 * actions (rebind / remove / reset) into new override layers, plus the
 * validation the dialog needs (exact conflicts, unreachable sequences). All
 * helpers return fresh objects and never mutate their inputs.
 */

import type { VimActionId, VimKeymap, VimKeymapOverrides, VimModeKeymap } from './keymap.ts'

/** Collapse whitespace and trim a typed or recorded key sequence. */
export function normalizeSequence(input: string): string {
  return input.trim().split(/\s+/).filter(Boolean).join(' ')
}

/** Deep-copy one override layer (defaults to an empty one). */
function cloneLayer(layer: Record<string, string | undefined> | undefined): Record<string, string | undefined> {
  return { ...(layer ?? {}) }
}

/** Deep-copy the override tree. */
function cloneOverrides(overrides: VimKeymapOverrides): VimKeymapOverrides {
  const copy: VimKeymapOverrides = {}
  for (const mode of Object.keys(overrides)) {
    copy[mode] = { ...overrides[mode] }
  }
  return copy
}

/** Bind `sequence` → `action` in one mode; returns a new overrides tree. */
export function setBinding(
  overrides: VimKeymapOverrides,
  mode: string,
  sequence: string,
  action: VimActionId,
): VimKeymapOverrides {
  const next = cloneOverrides(overrides)
  const layer = cloneLayer(next[mode])
  layer[sequence] = action
  next[mode] = layer
  return next
}

/**
 * Remove a binding. A built-in binding is neutralized with an empty override
 * (the `mergeKeymap` removal convention); a user-added binding drops its
 * override entry entirely. Empty mode layers are pruned.
 */
export function removeBinding(
  overrides: VimKeymapOverrides,
  mode: string,
  sequence: string,
  defaults: VimKeymap,
): VimKeymapOverrides {
  const next = cloneOverrides(overrides)
  const layer = cloneLayer(next[mode])
  if (defaults[mode as keyof VimKeymap]?.[sequence] !== undefined) layer[sequence] = ''
  else delete layer[sequence]
  if (Object.keys(layer).length === 0) delete next[mode]
  else next[mode] = layer
  return next
}

/** Rebind an action from an old sequence to a new one in a single atomic update. */
export function rebindAction(
  overrides: VimKeymapOverrides,
  mode: string,
  action: VimActionId,
  oldSequence: string,
  newSequence: string,
  defaults: VimKeymap,
): VimKeymapOverrides {
  let next = overrides
  if (oldSequence !== newSequence) next = removeBinding(next, mode, oldSequence, defaults)
  return setBinding(next, mode, newSequence, action)
}

/** The empty override layer — restores every built-in binding. */
export function resetOverrides(): VimKeymapOverrides {
  return {}
}

/** The action currently occupying `sequence` in `mode`, or null when free. */
export function bindingConflict(
  modeKeymap: VimModeKeymap,
  sequence: string,
  action: VimActionId,
): VimActionId | null {
  const existing = modeKeymap[sequence]
  if (existing !== undefined && existing !== action) return existing
  return null
}

/**
 * Whether `sequence` can never fire in `mode`: it is a strict prefix of an
 * existing binding (that binding resolves first), or an existing binding is a
 * strict prefix of it (pressing `sequence`'s prefix already triggers that
 * binding). Either way the new binding is unusable or breaks existing ones.
 */
export function isShadowedSequence(modeKeymap: VimModeKeymap, sequence: string): boolean {
  const others = Object.keys(modeKeymap).filter(other => other !== sequence)
  return others.some(other => sequence.startsWith(`${other} `) || other.startsWith(`${sequence} `))
}
