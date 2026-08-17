/**
 * Keymap editing helper unit specs: sequence normalization, override
 * add/remove/rebind/reset semantics (including the empty-override convention
 * for built-ins and mode-layer pruning), and the dialog's conflict /
 * unreachable-sequence validation.
 */
import { describe, expect, it } from 'vitest'
import { DEFAULT_KEYMAP } from '../src/core/keymap.ts'
import {
  bindingConflict,
  isShadowedSequence,
  normalizeSequence,
  rebindAction,
  removeBinding,
  resetOverrides,
  setBinding,
} from '../src/core/keymap-edit.ts'
import type { VimKeymapOverrides } from '../src/core/keymap.ts'

/** The normal-mode override layer, or {} when pruned. */
function normalOf(overrides: VimKeymapOverrides): Record<string, string | undefined> {
  return overrides.normal ?? {}
}

describe('normalizeSequence', () => {
  it('collapses whitespace and trims', () => {
    expect(normalizeSequence('  g   g ')).toBe('g g')
    expect(normalizeSequence('Ctrl+d')).toBe('Ctrl+d')
    expect(normalizeSequence('')).toBe('')
  })
})

describe('setBinding', () => {
  it('adds a binding without mutating the input', () => {
    const base: VimKeymapOverrides = { normal: { x: 'copy-row' } }
    const next = setBinding(base, 'normal', 'q', 'cursor-down')
    expect(normalOf(next)['q']).toBe('cursor-down')
    expect(normalOf(next)['x']).toBe('copy-row')
    expect(base.normal?.['q']).toBeUndefined()
    expect(base).toEqual({ normal: { x: 'copy-row' } })
  })

  it('overrides an existing binding in place', () => {
    const next = setBinding({ normal: { q: 'cursor-down' } }, 'normal', 'q', 'cursor-up')
    expect(normalOf(next)['q']).toBe('cursor-up')
    expect(Object.keys(normalOf(next))).toHaveLength(1)
  })
})

describe('removeBinding', () => {
  it('neutralizes a built-in binding with an empty override', () => {
    const next = removeBinding({}, 'normal', 'j', DEFAULT_KEYMAP)
    expect(normalOf(next)['j']).toBe('')
  })

  it('drops a user-added binding entirely', () => {
    const next = removeBinding({ normal: { x: 'copy-row' } }, 'normal', 'x', DEFAULT_KEYMAP)
    expect(next).toEqual({})
  })

  it('prunes empty mode layers', () => {
    const next = removeBinding({ normal: { x: 'copy-row' } }, 'normal', 'x', DEFAULT_KEYMAP)
    expect(Object.keys(next)).toEqual([])
  })
})

describe('rebindAction', () => {
  it('moves a built-in binding to a new sequence (old becomes empty)', () => {
    const next = rebindAction({}, 'normal', 'cursor-down', 'j', 'x', DEFAULT_KEYMAP)
    expect(normalOf(next)['x']).toBe('cursor-down')
    expect(normalOf(next)['j']).toBe('')
  })

  it('keeps unrelated defaults out of the overrides tree', () => {
    const next = rebindAction({}, 'normal', 'cursor-up', 'k', 'x', DEFAULT_KEYMAP)
    expect(normalOf(next)['j']).toBeUndefined()
    expect(normalOf(next)['k']).toBe('')
    expect(normalOf(next)['x']).toBe('cursor-up')
  })

  it('replaces a user-added binding without touching defaults', () => {
    const next = rebindAction({ normal: { x: 'copy-row' } }, 'normal', 'copy-row', 'x', 'q', DEFAULT_KEYMAP)
    expect(normalOf(next)['q']).toBe('copy-row')
    expect(normalOf(next)['x']).toBeUndefined()
    expect(Object.keys(normalOf(next))).toEqual(['q'])
  })
})

describe('resetOverrides', () => {
  it('returns a fresh empty tree', () => {
    expect(resetOverrides()).toEqual({})
  })
})

describe('bindingConflict', () => {
  it('reports the action occupying a sequence', () => {
    expect(bindingConflict(DEFAULT_KEYMAP.normal, 'j', 'cursor-up')).toBe('cursor-down')
  })

  it('allows the same action on the same sequence', () => {
    expect(bindingConflict(DEFAULT_KEYMAP.normal, 'j', 'cursor-down')).toBeNull()
  })

  it('returns null for a free sequence', () => {
    expect(bindingConflict(DEFAULT_KEYMAP.normal, 'x', 'cursor-down')).toBeNull()
  })
})

describe('isShadowedSequence', () => {
  it('flags a prefix of an existing multi-key sequence', () => {
    expect(isShadowedSequence(DEFAULT_KEYMAP.normal, 'g')).toBe(true)
  })

  it('flags a sequence that extends an existing multi-key sequence', () => {
    expect(isShadowedSequence(DEFAULT_KEYMAP.normal, 'g g x')).toBe(true)
  })

  it('accepts a free single key', () => {
    expect(isShadowedSequence(DEFAULT_KEYMAP.normal, 'x')).toBe(false)
  })

  it('accepts re-recording an existing sequence (itself excluded)', () => {
    expect(isShadowedSequence(DEFAULT_KEYMAP.normal, 'g g')).toBe(false)
    expect(isShadowedSequence(DEFAULT_KEYMAP.normal, 'z z')).toBe(false)
  })
})
