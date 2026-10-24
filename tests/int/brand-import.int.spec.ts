import { describe, it, expect } from 'vitest'
import { normalizeLegacyIconography } from '@/lib/brand-import'

describe('normalizeLegacyIconography', () => {
  it('moves legacy affiliation symbols into examples', () => {
    const doc = {
      name: 'Icons',
      examples: [{ name: 'Home', file: { id: 1 }, category: 'navigation' }],
      affiliationSymbols: {
        guidelines: { root: {} },
        symbols: [{ name: 'Berlin', symbol: { id: 2 }, purpose: 'local-group', usage: 'Footer' }],
      },
    }

    const result = normalizeLegacyIconography(doc)

    expect(result.examples).toEqual([
      { name: 'Home', file: { id: 1 }, category: 'navigation' },
      { name: 'Berlin', file: { id: 2 }, category: 'local-group', usage: 'Footer' },
    ])
    expect(result.affiliationSymbols).toEqual({ guidelines: { root: {} } })
  })

  it('handles missing examples and purpose', () => {
    const result = normalizeLegacyIconography({
      affiliationSymbols: { symbols: [{ name: 'X', symbol: 3 }] },
    })

    expect(result.examples).toEqual([{ name: 'X', file: 3, category: null, usage: null }])
  })

  it('returns docs in the current format unchanged', () => {
    const doc = { examples: [], affiliationSymbols: { placementRules: null } }
    expect(normalizeLegacyIconography(doc)).toBe(doc)
  })
})
