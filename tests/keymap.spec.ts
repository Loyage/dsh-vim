/**
 * Keymap model unit specs: built-in sanity, deep-merge overrides, removal by
 * empty value, and the Ctrl token collector the router arbitrates against.
 */
import { describe, expect, it } from 'vitest'
import { ctrlTokensOf, DEFAULT_KEYMAP, mergeKeymap } from '../src/core/keymap.ts'

describe('DEFAULT_KEYMAP', () => {
  it('ships a normal-mode binding table and insert Esc', () => {
    expect(DEFAULT_KEYMAP.normal['j']).toBe('cursor-down')
    expect(DEFAULT_KEYMAP.normal['k']).toBe('cursor-up')
    expect(DEFAULT_KEYMAP.normal['g g']).toBe('cursor-first')
    expect(DEFAULT_KEYMAP.normal['G']).toBe('cursor-last')
    expect(DEFAULT_KEYMAP.normal[':']).toBe('command-line')
    expect(DEFAULT_KEYMAP.normal['g ?']).toBe('keymap-editor')
    expect(DEFAULT_KEYMAP.insert['Esc']).toBe('escape')
    expect(DEFAULT_KEYMAP.command).toEqual({})
  })
})

describe('mergeKeymap', () => {
  it('deep-merges per-mode overrides over the built-ins', () => {
    const merged = mergeKeymap(DEFAULT_KEYMAP, {
      normal: { 'x': 'copy-row' },
    })
    expect(merged.normal['x']).toBe('copy-row')
    expect(merged.normal['j']).toBe('cursor-down')
  })

  it('removes a binding when the override value is empty', () => {
    const merged = mergeKeymap(DEFAULT_KEYMAP, {
      normal: { 'j': '' },
    })
    expect(merged.normal['j']).toBeUndefined()
    expect(merged.normal['k']).toBe('cursor-up')
  })

  it('never mutates the built-in table', () => {
    mergeKeymap(DEFAULT_KEYMAP, { normal: { 'x': 'copy-row' } })
    expect(DEFAULT_KEYMAP.normal['x']).toBeUndefined()
  })

  it('ignores malformed override layers', () => {
    const merged = mergeKeymap(DEFAULT_KEYMAP, { normal: null as never })
    expect(merged.normal).toEqual(DEFAULT_KEYMAP.normal)
  })
})

describe('ctrlTokensOf', () => {
  it('collects every registered Ctrl+ token', () => {
    const tokens = ctrlTokensOf(DEFAULT_KEYMAP)
    expect(tokens.has('Ctrl+d')).toBe(true)
    expect(tokens.has('Ctrl+u')).toBe(true)
    expect(tokens.has('Ctrl+1')).toBe(true)
    expect(tokens.has('Ctrl+2')).toBe(true)
    expect(tokens.has('Ctrl+h')).toBe(true)
    expect(tokens.has('Ctrl+l')).toBe(true)
    expect(tokens.size).toBe(6)
  })
})
