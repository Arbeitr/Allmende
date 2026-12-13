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

describe('brand import validation', () => {
  it('rejects unsafe media filenames in the manifest', async () => {
    const { manifestSchema } = await import('@/lib/brand-import-validation')
    const base = {
      schema: 'brand-platform-export',
      version: '1',
      brand: { id: 1 },
      collections: {},
    }
    const ok = manifestSchema.safeParse({
      ...base,
      media: [{ id: 1, filename: 'a.png' }],
    })
    expect(ok.success).toBe(true)
    for (const filename of ['../x.png', 'a/b.png', '.hidden', 'a\\b.png']) {
      const bad = manifestSchema.safeParse({ ...base, media: [{ id: 1, filename }] })
      expect(bad.success).toBe(false)
    }
  })

  it('strips admin-only brand fields for non-super-admins', async () => {
    const { restrictBrandFields } = await import('@/lib/brand-import-validation')
    const brand = { name: 'B', accessLevel: 'public', members: [9], maxTemplates: 5, createdBy: 3 }
    expect(restrictBrandFields(brand, false, 7)).toEqual({
      name: 'B',
      accessLevel: 'private',
      members: [7],
    })
    expect(restrictBrandFields(brand, true, 1)).toMatchObject({ accessLevel: 'public', members: [] })
  })
})
