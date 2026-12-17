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

    // Deliberately NOT passing req: this is best-effort cleanup. If the media is still
    // referenced elsewhere (e.g. a required relation), the failing DELETE would abort the
    // shared Postgres transaction and silently roll back the caller's update.
    await req.payload.delete({
      collection: 'media',
      id: oldThumbnailId,
      overrideAccess: true,
    })
  } catch (error) {
    // Non-fatal — failed cleanup should not block the primary operation
    req.payload.logger.warn(
      `Failed to cleanup orphaned thumbnail (media ID: ${oldThumbnailId}): ${error}`,
    )
  }
}
