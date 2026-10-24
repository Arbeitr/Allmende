import type { Payload, Where } from 'payload'
import type { ColorPalette } from '@/payload-types'

type AuthUser = Awaited<ReturnType<Payload['auth']>>['user']

/** Palettes the given viewer may see; private palettes are hidden from non-internal users. */
export async function getVisibleBrandPalettes({
  payload,
  brandId,
  user,
}: {
  payload: Payload
  brandId: number | string
  user: AuthUser
}): Promise<ColorPalette[]> {
  const isInternalUser =
    user?.role === 'creator' || user?.role === 'admin' || user?.role === 'sub-admin'
  const noPrivateFilter: Where = {
    or: [{ isPrivate: { equals: false } }, { isPrivate: { exists: false } }],
  }

  const result = await payload.find({
    collection: 'color-palettes',
    where: isInternalUser
      ? { brand: { equals: brandId } }
      : { and: [{ brand: { equals: brandId } }, noPrivateFilter] },
    limit: 50,
    depth: 0,
    user: user ?? undefined,
    overrideAccess: false,
  })
  return result.docs
}
