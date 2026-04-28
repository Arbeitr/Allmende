import type { PayloadRequest } from 'payload'

/**
 * Log an activity to the ActivityLog collection.
 * Fire-and-forget — never throws.
 */
export async function logActivity(
  req: PayloadRequest,
  opts: {
    action:
      | 'create'
      | 'update'
      | 'delete'
      | 'publish'
      | 'login'
      | 'invitation_sent'
      | 'invitation_accepted'
    collection: string
    documentId?: string | number
    summary?: string
  },
): Promise<void> {
  try {
    await req.payload.create({
      collection: 'activity-log',
      data: {
        action: opts.action,
        collection: opts.collection,
        documentId: opts.documentId != null ? String(opts.documentId) : undefined,
        user: req.user?.id ?? undefined,
        summary: opts.summary,
        ipAddress: req.headers?.get?.('x-forwarded-for')?.split(',')[0]?.trim() || undefined,
      },
      draft: true,
      req,
    })
  } catch {
    // Fire-and-forget — never fail the parent operation
  }
}
