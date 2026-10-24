import { describe, it, expect } from 'vitest'
import {
  buildBrandColorMap,
  colorKey,
  HEX_PATTERN,
  ID_PATTERN,
  resolveRelationId,
} from '@/lib/lexical/brandColor/shared'

describe('brandColor shared helpers', () => {
  it('accepts valid hex values and rejects CSS injection', () => {
    expect(HEX_PATTERN.test('#0066CC')).toBe(true)
    expect(HEX_PATTERN.test('#fff')).toBe(true)
    expect(HEX_PATTERN.test('red;background:url(x)')).toBe(false)
    expect(HEX_PATTERN.test('#0066CC;x')).toBe(false)
    expect(HEX_PATTERN.test('')).toBe(false)
  })

  it('rejects malformed IDs', () => {
    expect(ID_PATTERN.test('6650f3a1c2e4b5d6')).toBe(true)
    expect(ID_PATTERN.test('a:b')).toBe(false)
    expect(ID_PATTERN.test('../x')).toBe(false)
    expect(ID_PATTERN.test('')).toBe(false)
  })

  it('resolves relation IDs from ids and populated objects', () => {
    expect(resolveRelationId(12)).toBe(12)
    expect(resolveRelationId({ id: 12 })).toBe(12)
    expect(resolveRelationId({ id: '../x' })).toBeNull()
    expect(resolveRelationId(null)).toBeNull()
  })

  it('builds a map and skips colors with invalid hex or ids', () => {
    const map = buildBrandColorMap([
      {
        id: 1,
        name: 'Primary',
        colors: [
          { id: 'abc', name: 'Blue', hex: '#0066CC' },
          { id: 'def', name: 'Bad', hex: 'red;background:url(x)' },
          { id: 'a:b', name: 'BadId', hex: '#000000' },
          { name: 'NoId', hex: '#000000' },
        ],
      },
    ])
    expect(Object.keys(map)).toEqual([colorKey(1, 'abc')])
    expect(map['1:abc']).toEqual({ name: 'Blue', hex: '#0066CC', paletteName: 'Primary' })
  })
})
