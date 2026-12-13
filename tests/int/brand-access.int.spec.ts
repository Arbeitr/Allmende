import { describe, it, expect, vi } from 'vitest'
import type { PayloadRequest, Where } from 'payload'
import {
  assetScopedRead,
  brandScopedRead,
  brandScopedWriteAccess,
  enforceBrandMembership,
} from '@/lib/access/brand-access'
import { Brands } from '@/collections/Brands'

type MockUser = { id: number; role: string } | null

const PUBLIC_ID = 1
const PRIVATE_ID = 2

// Simulates the DB: brand 2 is private with member 10; brand 1 is public without members
function makeReq(user: MockUser, memberOf: number[] = []) {
  const find = vi.fn(
    async ({ where, overrideAccess }: { where?: Where; overrideAccess?: boolean }) => {
      if (overrideAccess === false) {
        const visible = [{ id: PUBLIC_ID, slug: 'public-brand' }]
        if (user?.role === 'admin' || memberOf.includes(PRIVATE_ID))
          visible.push({ id: PRIVATE_ID, slug: 'private-brand' })
        return { docs: visible }
      }
      if (where && 'members' in where) return { docs: memberOf.map((id) => ({ id })) }
      return { docs: [] }
    },
  )
  const count = vi.fn(async ({ where }: { where: { and: [{ id: { equals: number } }] } }) => ({
    totalDocs: memberOf.includes(where.and[0].id.equals) ? 1 : 0,
  }))
  return { user, context: {}, payload: { find, count } } as unknown as PayloadRequest
}

const PUBLIC_CLAUSE = { accessLevel: { equals: 'public' } }
// Unlisted brands marked `unlistedMembersOnly` are excluded for non-members
const OPEN_UNLISTED_CLAUSE = {
  and: [{ accessLevel: { equals: 'unlisted' } }, { unlistedMembersOnly: { not_equals: true } }],
}

const readBrands = (req: PayloadRequest) =>
  (Brands.access!.read as (args: { req: PayloadRequest }) => Promise<boolean | Where>)({ req })

describe('Brands read access', () => {
  it('admin sees all brands', async () => {
    expect(await readBrands(makeReq({ id: 1, role: 'admin' }))).toBe(true)
  })

  it('non-member sub-admin does not get private brands', async () => {
    const result = await readBrands(makeReq({ id: 5, role: 'sub-admin' }))
    expect(result).toEqual({ or: [PUBLIC_CLAUSE, OPEN_UNLISTED_CLAUSE] })
  })

  it.each(['sub-admin', 'creator', 'viewer'])(
    'member %s gets their private brand',
    async (role) => {
      const result = await readBrands(makeReq({ id: 10, role }, [PRIVATE_ID]))
      expect(result).toEqual({
        or: [PUBLIC_CLAUSE, OPEN_UNLISTED_CLAUSE, { id: { in: [PRIVATE_ID] } }],
      })
    },
  )

  it('anonymous sees public only', async () => {
    expect(await readBrands(makeReq(null))).toEqual({ accessLevel: { equals: 'public' } })
  })

  it('yunohost_setup sees nothing', async () => {
    expect(await readBrands(makeReq({ id: 3, role: 'yunohost_setup' }))).toBe(false)
  })
})

describe('Brands update access', () => {
  const update = Brands.access!.update as (args: {
    req: PayloadRequest
  }) => Promise<boolean | Where>

  it('non-member sub-admin cannot update any brand', async () => {
    expect(await update({ req: makeReq({ id: 5, role: 'sub-admin' }) })).toBe(false)
  })

  it('member sub-admin can update only member brands', async () => {
    expect(await update({ req: makeReq({ id: 10, role: 'sub-admin' }, [PRIVATE_ID]) })).toEqual({
      id: { in: [PRIVATE_ID] },
    })
  })
})

describe('brand-scoped read helpers', () => {
  it('sub-admin no longer bypasses brandScopedRead', async () => {
    const result = await brandScopedRead({ req: makeReq({ id: 5, role: 'sub-admin' }) } as never)
    expect(result).toEqual({ brand: { in: [PUBLIC_ID] } })
  })

  it('sub-admin is internal in assetScopedRead (sees isPrivate items)', async () => {
    const result = await assetScopedRead({ req: makeReq({ id: 5, role: 'sub-admin' }) } as never)
    expect(result).toEqual({ brand: { in: [PUBLIC_ID] } })
  })

  it('viewer member sees private brand assets but not isPrivate items', async () => {
    const result = await assetScopedRead({
      req: makeReq({ id: 10, role: 'viewer' }, [PRIVATE_ID]),
    } as never)
    expect(result).toEqual({
      and: [
        { brand: { in: [PUBLIC_ID, PRIVATE_ID] } },
        { or: [{ isPrivate: { not_equals: true } }, { isPrivate: { exists: false } }] },
      ],
    })
  })
})

describe('brandScopedWriteAccess', () => {
  const access = brandScopedWriteAccess()
  const accessUnbranded = brandScopedWriteAccess({ allowUnbranded: true })

  it('non-member creator cannot update items of public brands', async () => {
    expect(await access.update({ req: makeReq({ id: 5, role: 'creator' }) } as never)).toBe(false)
  })

  it('member creator can update items of member brands', async () => {
    const req = makeReq({ id: 10, role: 'creator' }, [PUBLIC_ID])
    expect(await access.update({ req } as never)).toEqual({ brand: { in: [PUBLIC_ID] } })
  })

  it('non-member can still update unbranded items when allowed', async () => {
    const req = makeReq({ id: 5, role: 'creator' })
    expect(await accessUnbranded.update({ req } as never)).toEqual({ brand: { exists: false } })
  })

  it('delete requires ownership and membership', async () => {
    const req = makeReq({ id: 10, role: 'sub-admin' }, [PRIVATE_ID])
    expect(await access.delete({ req } as never)).toEqual({
      and: [{ createdBy: { equals: 10 } }, { brand: { in: [PRIVATE_ID] } }],
    })
  })

  it('viewer cannot write', async () => {
    const req = makeReq({ id: 10, role: 'viewer' }, [PRIVATE_ID])
    expect(await access.create({ req } as never)).toBe(false)
    expect(await access.update({ req } as never)).toBe(false)
  })
})

describe('enforceBrandMembership', () => {
  const run = (req: PayloadRequest, data: Record<string, unknown>) =>
    enforceBrandMembership({ data, req } as never)

  it('rejects assigning a brand the user is not a member of', async () => {
    await expect(run(makeReq({ id: 5, role: 'sub-admin' }), { brand: PRIVATE_ID })).rejects.toThrow(
      /not a member/,
    )
  })

  it('allows member brands, unbranded data and system operations', async () => {
    await expect(
      run(makeReq({ id: 10, role: 'creator' }, [PRIVATE_ID]), { brand: PRIVATE_ID }),
    ).resolves.toEqual({ brand: PRIVATE_ID })
    await expect(run(makeReq({ id: 5, role: 'creator' }), { name: 'x' })).resolves.toEqual({
      name: 'x',
    })
    await expect(run(makeReq(null), { brand: PRIVATE_ID })).resolves.toEqual({ brand: PRIVATE_ID })
  })
})
