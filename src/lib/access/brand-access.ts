import type { Access, PayloadRequest, Where } from 'payload'
import { isSubAdminOrAbove } from './roles'

/**
 * Get the IDs of brands the current user has access to.
 * Leverages the Brands collection's own access control.
 * Results are cached in req.context for the duration of the request.
 */
export async function getAccessibleBrandIds(req: PayloadRequest): Promise<number[]> {
  // Check cache first
  if (req.context?.accessibleBrandIds) {
    return req.context.accessibleBrandIds as number[]
  }

  // yunohost_setup role has no data access until TOTP setup is complete
  if (req.user?.role === 'yunohost_setup') {
    return []
  }

  const result = await req.payload.find({
    collection: 'brands',
    limit: 0,
    depth: 0,
    select: { name: true },
    user: req.user ?? undefined,
    overrideAccess: false,
  })

  const ids = result.docs.map((doc) => doc.id)

  // Cache for subsequent access control calls in the same request
  if (!req.context) {
    req.context = {}
  }
  req.context.accessibleBrandIds = ids

  return ids
}

/**
 * Brand-scoped read access for collections where items are always associated with a brand.
 * Items without a brand assigned are only visible to admins.
 *
 * - Admin → all
 * - Others → only items whose brand is in their accessible brand list
 */
export const brandScopedRead: Access = async ({ req }) => {
  if (isSubAdminOrAbove(req.user)) return true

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
  if (isSubAdminOrAbove(req.user)) return true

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
 * Items marked as private are visible only to admins and creators (internal team).
 * Viewers and anonymous users are excluded from private items.
 *
 * - Admin → all
 * - Creator → all brand-accessible items (isPrivate has no effect)
 * - Viewer / Anonymous → brand-accessible items where isPrivate is not true
 */
export const assetScopedRead: Access = async ({ req }) => {
  if (isSubAdminOrAbove(req.user)) return true

  const brandIds = await getAccessibleBrandIds(req)

  if (brandIds.length === 0) return false

  const isInternalUser = req.user?.role === 'creator'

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
 * Access control for the Media collection.
 * Derives access from the associated brand's visibility rather than a per-item field.
 *
 * - Admin → all
 * - yunohost_setup → none (TOTP not yet complete)
 * - Authenticated → brandScopedReadWithUnbranded (inherits brand visibility)
 * - Anonymous → only media explicitly from public/unlisted brands; unbranded files are NOT public
 */
export const mediaRead: Access = async ({ req }) => {
  if (isSubAdminOrAbove(req.user)) return true
  if (req.user?.role === 'yunohost_setup') return false

  if (req.user) {
    return brandScopedReadWithUnbranded({ req } as Parameters<
      typeof brandScopedReadWithUnbranded
    >[0])
  }

  // Anonymous: only files explicitly associated with a public/unlisted brand.
  // Unbranded files are not world-readable — they require authentication.
  const result = await req.payload.find({
    collection: 'brands',
    where: { accessLevel: { in: ['public', 'unlisted'] } },
    limit: 0,
    depth: 0,
    select: { name: true },
    overrideAccess: true,
  })

  const ids = result.docs.map((doc) => doc.id)

  if (ids.length === 0) return false

  return {
    brand: { in: ids },
  } as Where
}
