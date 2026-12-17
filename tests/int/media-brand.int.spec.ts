import { describe, it, expect, vi } from 'vitest'
import type { PayloadRequest, Where } from 'payload'
import { mediaRead } from '@/lib/access/brand-access'
import { createSyncMediaBrandHook } from '@/lib/hooks/syncMediaBrand'

type MockUser = { id: number; role: string }

function makeReq(user: MockUser, accessibleBrands: number[]) {
  const find = vi.fn(
    async ({ collection, overrideAccess }: { collection: string; overrideAccess?: boolean }) => {
      if (collection === 'brands' && overrideAccess === false) {
        return { docs: accessibleBrands.map((id) => ({ id, slug: `b${id}` })) }
      }
      if (collection === 'users') return { docs: [{ id: 1, avatar: 77 }] }
      if (collection === 'guidelines') return { docs: [{ id: 3, featuredImage: 88 }] }
      return { docs: [] }
    },
  )
  return {
    user,
    context: {},
    payload: {
      find,
      collections: {
        guidelines: {
          config: { fields: [{ name: 'featuredImage', type: 'upload', relationTo: 'media' }] },
        },
      },
    },
  } as unknown as PayloadRequest
}

const read = (req: PayloadRequest) =>
  (mediaRead as (args: { req: PayloadRequest }) => Promise<boolean | Where>)({ req })

describe('mediaRead for authenticated users', () => {
  it('does not expose unbranded media to viewers/creators', async () => {
    for (const role of ['viewer', 'creator']) {
      const result = (await read(makeReq({ id: 5, role }, [1]))) as { or: Where[] }
      expect(result.or).not.toContainEqual({ brand: { exists: false } })
      expect(result.or).toContainEqual({ brand: { in: [1] } })
      expect(result.or).toContainEqual({ createdBy: { equals: 5 } })
    }
  })

  it('lets sub-admin read unbranded media', async () => {
    const result = (await read(makeReq({ id: 5, role: 'sub-admin' }, []))) as { or: Where[] }
    expect(result.or).toContainEqual({ brand: { exists: false } })
  })

  it('keeps avatars and brandless guideline images readable', async () => {
    const result = (await read(makeReq({ id: 5, role: 'viewer' }, []))) as { or: Where[] }
    expect(result.or).toContainEqual({ id: { in: [77, 88] } })
  })
})

describe('syncMediaBrand hook', () => {
  const run = async (doc: Record<string, unknown>, context: Record<string, unknown> = {}) => {
    const update = vi.fn(async () => ({}))
    const hook = createSyncMediaBrandHook()
    await hook({
      doc,
      context,
      req: { payload: { update, logger: { error: vi.fn() } } },
      collection: {
        fields: [
          { name: 'brand', type: 'relationship', relationTo: 'brands' },
          {
            name: 'files',
            type: 'group',
            fields: [{ name: 'png', type: 'upload', relationTo: 'media' }],
          },
        ],
      },
    } as never)
    return update
  }

  it('assigns the doc brand to unbranded referenced media only', async () => {
    const update = await run({ brand: 2, files: { png: 9 } })
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'media',
        where: { and: [{ id: { in: [9] } }, { brand: { exists: false } }] },
        data: { brand: 2 },
      }),
    )
  })

  it('skips brandless docs and flagged contexts', async () => {
    expect(await run({ files: { png: 9 } })).not.toHaveBeenCalled()
    expect(
      await run({ brand: 2, files: { png: 9 } }, { skipMediaBrandSync: true }),
    ).not.toHaveBeenCalled()
  })
})
