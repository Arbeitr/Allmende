import type { PayloadRequest } from 'payload'

/**
 * Delete an orphaned thumbnail media record if it matches the expected folder tag.
 * Non-fatal: logs a warning on failure instead of throwing.
 */
export async function cleanupOrphanedThumbnail(
  req: PayloadRequest,
  oldThumbnailId: number,
  allowedFolder: string,
): Promise<void> {
  try {
    const media = await req.payload.findByID({
      collection: 'media',
      id: oldThumbnailId,
      depth: 0,
      req,
    })

    if (media?.folder !== allowedFolder) return

    await req.payload.delete({
      collection: 'media',
      id: oldThumbnailId,
      req,
    })
  } catch (error) {
    // Non-fatal — failed cleanup should not block the primary operation
    req.payload.logger.warn(
      `Failed to cleanup orphaned thumbnail (media ID: ${oldThumbnailId}): ${error}`,
    )
  }
}
