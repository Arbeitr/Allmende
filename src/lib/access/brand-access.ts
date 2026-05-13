import type { Access, PayloadRequest, Where } from 'payload'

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
  if (req.user?.role === 'admin') return true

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
  if (req.user?.role === 'admin') return true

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
