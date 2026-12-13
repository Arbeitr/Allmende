import { APIError } from 'payload'
import type { Access, CollectionBeforeChangeHook, PayloadRequest, Where } from 'payload'
import { isCreatorOrAbove, isSubAdminOrAbove, isSuperAdmin } from './roles'
import { collectMediaIds } from '@/lib/hooks/syncMediaBrand'

export type AccessibleBrand = { id: number; slug: string }

/**
 * Brands the current user may read (Brands collection access applied).
 * Cached in req.context for the duration of the request.
 */
export async function getAccessibleBrands(req: PayloadRequest): Promise<AccessibleBrand[]> {
  if (req.context?.accessibleBrands) {
    return req.context.accessibleBrands as AccessibleBrand[]
  }

  if (req.user?.role === 'yunohost_setup') {
    return []
  }

  const result = await req.payload.find({
    collection: 'brands',
    limit: 0,
    depth: 0,
    select: { slug: true },
    user: req.user ?? undefined,
    overrideAccess: false,
  })

  const brands = result.docs.map((doc) => ({ id: doc.id, slug: doc.slug ?? '' }))

  if (!req.context) {
    req.context = {}
  }
  req.context.accessibleBrands = brands

  return brands
}

export async function getAccessibleBrandIds(req: PayloadRequest): Promise<number[]> {
  return (await getAccessibleBrands(req)).map((b) => b.id)
}

/**
 * IDs of brands where the current user is listed in `members` (any access level).
 * Cached in req.context for the duration of the request.
 */
export async function getMemberBrandIds(req: PayloadRequest): Promise<number[]> {
  if (!req.user || req.user.role === 'yunohost_setup') return []

  if (req.context?.memberBrandIds) {
    return req.context.memberBrandIds as number[]
  }

  const result = await req.payload.find({
    collection: 'brands',
    where: { members: { equals: req.user.id } },
    limit: 0,
    depth: 0,
    select: { name: true },
    overrideAccess: true,
  })

  const ids = result.docs.map((doc) => doc.id)

  if (!req.context) {
    req.context = {}
  }
  req.context.memberBrandIds = ids

  return ids
}

async function memberBrandConstraint(
  req: PayloadRequest,
  allowUnbranded: boolean,
): Promise<Where | false> {
  const ids = await getMemberBrandIds(req)
  const conditions: Where[] = []
  if (ids.length > 0) conditions.push({ brand: { in: ids } })
  if (allowUnbranded) conditions.push({ brand: { exists: false } })
  if (conditions.length === 0) return false
  return conditions.length === 1 ? conditions[0] : { or: conditions }
}

/**
 * Write access for brand-related collections:
 * - Admin → all
 * - Sub-admin / creator → create (brand validated by `enforceBrandMembership`),
 *   update items of member brands, delete own items of member brands
 * - Others → none
 */
export function brandScopedWriteAccess({ allowUnbranded = false } = {}): {
  create: Access
  update: Access
  delete: Access
} {
  return {
    create: ({ req }) => isCreatorOrAbove(req.user),
    update: async ({ req }) => {
      if (isSuperAdmin(req.user)) return true
      if (!isCreatorOrAbove(req.user)) return false
      return memberBrandConstraint(req, allowUnbranded)
    },
    delete: async ({ req }) => {
      if (isSuperAdmin(req.user)) return true
      if (!req.user || !isCreatorOrAbove(req.user)) return false
      const brandConstraint = await memberBrandConstraint(req, allowUnbranded)
      if (!brandConstraint) return false
      return { and: [{ createdBy: { equals: req.user.id } }, brandConstraint] } as Where
    },
  }
}

/**
 * Rejects create/update that assigns a brand the user is not a member of.
 * Skipped for system operations (no user) and admins.
 */
export const enforceBrandMembership: CollectionBeforeChangeHook = async ({ data, req }) => {
  if (!req.user || isSuperAdmin(req.user)) return data

  const brand = data?.brand as number | { id: number } | null | undefined
  if (brand === undefined || brand === null) return data

  const brandId = typeof brand === 'object' ? brand.id : brand
  // Query directly (not cached) so a brand created earlier in this transaction is found
  const { totalDocs } = await req.payload.count({
    collection: 'brands',
    where: { and: [{ id: { equals: brandId } }, { members: { equals: req.user.id } }] },
    overrideAccess: true,
    req,
  })

  if (totalDocs === 0) {
    throw new APIError('You are not a member of this brand', 403)
  }

  return data
}

/**
 * Brand-scoped read access for collections where items are always associated with a brand.
 * Items without a brand assigned are only visible to admins.
 *
 * - Admin → all
 * - Others → only items whose brand is in their accessible brand list
 */
export const brandScopedRead: Access = async ({ req }) => {
  if (isSuperAdmin(req.user)) return true

  const brandIds = await getAccessibleBrandIds(req)

  if (brandIds.length === 0) return false

  return {
    brand: { in: brandIds },
  } as Where
}

/**
 * Brand-scoped read access that also allows unbranded items (brand is null/empty).
 * Used for collections like Guidelines where global (brandless) items are intentional.
 *
 * - Admin → all
 * - Others → items with no brand OR items whose brand is accessible
 */
export const brandScopedReadWithUnbranded: Access = async ({ req }) => {
  if (isSuperAdmin(req.user)) return true

  const brandIds = await getAccessibleBrandIds(req)

  if (brandIds.length === 0) {
    return {
      brand: { exists: false },
    } as Where
  }

  return {
    or: [{ brand: { exists: false } }, { brand: { in: brandIds } }],
  } as Where
}

/**
 * Brand-scoped read for the 4 assets-page collections (LogoSets, ColorPalettes,
 * TypographySpecs, DownloadableAssets) that also have an `isPrivate` field.
 * Items marked as private are visible only to admins, sub-admins and creators (internal team).
 * Viewers and anonymous users are excluded from private items.
 *
 * - Admin → all
 * - Sub-admin / Creator → all brand-accessible items (isPrivate has no effect)
 * - Viewer / Anonymous → brand-accessible items where isPrivate is not true
 */
export const assetScopedRead: Access = async ({ req }) => {
  if (isSuperAdmin(req.user)) return true

  const brandIds = await getAccessibleBrandIds(req)

  if (brandIds.length === 0) return false

  const isInternalUser = isCreatorOrAbove(req.user)

  if (!isInternalUser) {
    // Viewer-role and anonymous users cannot see private items
    return {
      and: [
        { brand: { in: brandIds } },
        { or: [{ isPrivate: { not_equals: true } }, { isPrivate: { exists: false } }] },
      ],
    } as Where
  }

  return {
    brand: { in: brandIds },
  } as Where
}

/**
 * Unbranded media that is intentionally readable by every authenticated user:
 * user avatars and media referenced by brandless Guidelines. Cached per request.
 */
async function getSharedMediaIds(req: PayloadRequest): Promise<Array<number | string>> {
  if (req.context?.sharedMediaIds) {
    return req.context.sharedMediaIds as Array<number | string>
  }

  const ids = new Set<number | string>()

  const users = await req.payload.find({
    collection: 'users',
    where: { avatar: { exists: true } },
    limit: 0,
    depth: 0,
    select: { avatar: true },
    overrideAccess: true,
  })
  for (const u of users.docs) {
    const avatar = (u as { avatar?: unknown }).avatar
    if (typeof avatar === 'number' || typeof avatar === 'string') ids.add(avatar)
  }

  const guidelines = await req.payload.find({
    collection: 'guidelines',
    where: { brand: { exists: false } },
    limit: 0,
    depth: 0,
    overrideAccess: true,
  })
  const guidelineFields = req.payload.collections.guidelines.config.fields
  for (const g of guidelines.docs) collectMediaIds(guidelineFields, g, ids)

  const result = [...ids]
  if (!req.context) req.context = {}
  req.context.sharedMediaIds = result
  return result
}

/** Public and unlisted brands: reachable by anyone who has the link. */
async function getLinkReachableBrandIds(req: PayloadRequest): Promise<number[]> {
  const result = await req.payload.find({
    collection: 'brands',
    where: { accessLevel: { in: ['public', 'unlisted'] } },
    limit: 0,
    depth: 0,
    select: { name: true },
    overrideAccess: true,
  })
  return result.docs.map((doc) => doc.id)
}

/**
 * Access control for the Media collection.
 * Derives access from the associated brand's visibility rather than a per-item field.
 *
 * - Admin → all
 * - yunohost_setup → none (TOTP not yet complete)
 * - Authenticated → media of accessible brands, own uploads, shared media (user avatars,
 *   images of brandless guidelines); sub-admin+ additionally all unbranded media
 * - Anonymous → only media explicitly from public/unlisted brands; unbranded files are NOT public
 */
export const mediaRead: Access = async ({ req }) => {
  if (isSuperAdmin(req.user)) return true
  if (req.user?.role === 'yunohost_setup') return false

  if (req.user) {
    const brandIds = await getAccessibleBrandIds(req)
    const sharedIds = await getSharedMediaIds(req)

    const clauses: Where[] = [{ createdBy: { equals: req.user.id } }]
    // Unlisted brands stay reachable by link even when hidden from listings
    const linkBrandIds = await getLinkReachableBrandIds(req)
    const visibleBrandIds = [...new Set([...brandIds, ...linkBrandIds])]
    if (visibleBrandIds.length > 0) clauses.push({ brand: { in: visibleBrandIds } })
    if (isSubAdminOrAbove(req.user)) clauses.push({ brand: { exists: false } })
    if (sharedIds.length > 0) clauses.push({ id: { in: sharedIds } })

    return { or: clauses } as Where
  }

  // Anonymous: only files explicitly associated with a public/unlisted brand.
  // Unbranded files are not world-readable — they require authentication.
  const ids = await getLinkReachableBrandIds(req)

  if (ids.length === 0) return false

  return {
    brand: { in: ids },
  } as Where
}
