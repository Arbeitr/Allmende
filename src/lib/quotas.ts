import type { PayloadRequest } from 'payload'
import { APIError } from 'payload'
import type { Brand, Media } from '@/payload-types'

/**
 * Check whether a brand has exceeded its template quota.
 * Throws an Error with a user-facing message if the quota is exceeded.
 * Returns silently if within quota or no quota is set.
 */
export async function checkTemplateQuota(req: PayloadRequest, brandId: number): Promise<void> {
  const brand = await req.payload.findByID({
    collection: 'brands',
    id: brandId,
    depth: 0,
    req,
  })

  const maxTemplates = (brand as Brand).maxTemplates
  if (!maxTemplates || maxTemplates <= 0) return // no limit

  const { totalDocs } = await req.payload.count({
    collection: 'templates',
    where: { brand: { equals: brandId } },
    req,
  })

  if (totalDocs >= maxTemplates) {
    throw new APIError(
      `Template quota exceeded: brand "${brand.name}" allows ${maxTemplates} templates (currently ${totalDocs})`,
      400,
    )
  }
}

/**
 * Check whether a brand has exceeded its storage quota.
 * Sums Media.filesize for all media belonging to this brand.
 * Throws if over the configured maxStorageMB.
 */
export async function checkStorageQuota(
  req: PayloadRequest,
  brandId: number,
  incomingFileSize: number, // bytes
): Promise<void> {
  const brand = await req.payload.findByID({
    collection: 'brands',
    id: brandId,
    depth: 0,
    req,
  })

  const maxStorageMB = (brand as Brand).maxStorageMB
  if (!maxStorageMB || maxStorageMB <= 0) return // no limit

  // Sum existing media sizes for this brand
  const brandMedia = await req.payload.find({
    collection: 'media',
    where: { brand: { equals: brandId } },
    limit: 0, // count only
    depth: 0,
    req,
  })

  let totalBytes = 0
  for (const doc of brandMedia.docs) {
    const filesize = (doc as Media).filesize
    if (typeof filesize === 'number') {
      totalBytes += filesize
    }
  }

  const maxBytes = maxStorageMB * 1024 * 1024
  if (totalBytes + incomingFileSize > maxBytes) {
    const usedMB = (totalBytes / (1024 * 1024)).toFixed(1)
    throw new APIError(
      `Storage quota exceeded: brand "${brand.name}" allows ${maxStorageMB} MB (used ${usedMB} MB)`,
      400,
    )
  }
}

/**
 * Check whether a user has exceeded the daily invitation limit.
 * Default: 10 per day (configurable via INVITATION_DAILY_LIMIT env var).
 */
export async function checkInvitationRateLimit(req: PayloadRequest, userId: number): Promise<void> {
  const dailyLimit = Number(process.env.INVITATION_DAILY_LIMIT) || 10

  const oneDayAgo = new Date()
  oneDayAgo.setDate(oneDayAgo.getDate() - 1)

  const { totalDocs } = await req.payload.count({
    collection: 'invitations',
    where: {
      and: [
        { invitedBy: { equals: userId } },
        { createdAt: { greater_than: oneDayAgo.toISOString() } },
      ],
    },
    req,
  })

  if (totalDocs >= dailyLimit) {
    throw new APIError(`Invitation limit reached: max ${dailyLimit} invitations per day`, 400)
  }
}
