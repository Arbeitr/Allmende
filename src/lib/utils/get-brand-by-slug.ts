import type { Payload } from 'payload'
import type { Brand } from '@/payload-types'

interface GetBrandBySlugOptions {
  slug: string
  payload: Payload
  headers?: Headers
  depth?: number
}

/**
 * Shared brand resolution helper used by all brand pages.
 *
 * Security model:
 * 1. Try access-controlled query (respects user role + brand accessLevel)
 * 2. If not found AND user is anonymous → try unlisted fallback (direct URL access)
 * 3. Private brands are never accessible to anonymous users
 *
 * This allows unlisted brands to be viewed via direct URL by anyone,
 * while keeping them out of listings and the REST API for anonymous users.
 */
export async function getBrandBySlug({
  slug,
  payload,
  headers,
  depth = 1,
}: GetBrandBySlugOptions): Promise<Brand | null> {
  // Determine the current user
  let user = null
  if (headers) {
    const authResult = await payload.auth({ headers })
    user = authResult.user
  }

  // Attempt 1: Access-controlled query
  const result = await payload.find({
    collection: 'brands',
    where: { slug: { equals: slug } },
    limit: 1,
    depth,
    user: user ?? undefined,
    overrideAccess: false,
  })

  if (result.docs[0]) {
    return result.docs[0]
  }

  // Attempt 2: Unlisted fallback for anonymous/non-member users
  // Only allow access if the brand is explicitly 'unlisted' (not 'private')
  // eslint-disable-next-line no-restricted-syntax -- exactly 'viewer'; no helper for the lowest role
  if (!user || user.role === 'viewer') {
    const unlistedResult = await payload.find({
      collection: 'brands',
      where: {
        and: [{ slug: { equals: slug } }, { accessLevel: { equals: 'unlisted' } }],
      },
      limit: 1,
      depth,
    })

    if (unlistedResult.docs[0]) {
      return unlistedResult.docs[0]
    }
  }

  return null
}
