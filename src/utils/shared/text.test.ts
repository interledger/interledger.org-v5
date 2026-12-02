import { describe, expect, it } from 'vitest'
import { capitalize } from './text'

describe('capitalize', () => {
  it('uppercases only the first character', () => {
    expect(capitalize('enero de 2025')).toBe('Enero de 2025')
  })

  it('handles an accented first letter', () => {
    expect(capitalize('árbol')).toBe('Árbol')
  })

  it('leaves a capitalized string unchanged', () => {
    expect(capitalize('Wed 5 Nov')).toBe('Wed 5 Nov')
  })

  it('returns an empty string unchanged', () => {
    expect(capitalize('')).toBe('')
  })
})
