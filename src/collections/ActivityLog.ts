import type { CollectionConfig } from 'payload'

/**
 * Activity Log Collection
 *
 * Tracks significant actions across the platform for audit purposes.
 * Append-only — entries are created by hooks on other collections.
 *
 * Retention: configurable via ACTIVITY_LOG_RETENTION_DAYS env var (default 180).
 */
export const ActivityLog: CollectionConfig = {
  slug: 'activity-log',
  admin: {
    useAsTitle: 'action',
    defaultColumns: ['action', 'collection', 'user', 'createdAt'],
    group: 'System',
    description: 'Platform activity audit trail',
  },
  access: {
    read: ({ req: { user } }) => {
      if (!user) return false
      return user.role === 'admin'
    },
    // Only system can create (via hooks)
    create: () => false,
    update: () => false,
    delete: ({ req: { user } }) => {
      if (!user) return false
      return user.role === 'admin'
    },
  },
  fields: [
    {
      name: 'action',
      type: 'select',
      required: true,
      options: [
        { label: 'Created', value: 'create' },
        { label: 'Updated', value: 'update' },
        { label: 'Deleted', value: 'delete' },
        { label: 'Published', value: 'publish' },
        { label: 'Login', value: 'login' },
        { label: 'Invitation Sent', value: 'invitation_sent' },
        { label: 'Invitation Accepted', value: 'invitation_accepted' },
        { label: 'Invitation Failed', value: 'invitation_failed' },
        { label: 'Invitation Retry Failed', value: 'invitation_retry_failed' },
        { label: 'Invitation Retry Success', value: 'invitation_retry_success' },
      ],
    },
    {
      name: 'collection',
      type: 'text',
      required: true,
      index: true,
      admin: {
        description: 'The collection that was acted upon',
      },
    },
    {
      name: 'documentId',
      type: 'text',
      index: true,
      admin: {
        description: 'ID of the affected document',
      },
    },
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      index: true,
      admin: {
        description: 'User who performed the action',
      },
    },
    {
      name: 'summary',
      type: 'text',
      admin: {
        description: 'Human-readable description of what happened',
      },
    },
    {
      name: 'ipAddress',
      type: 'text',
    },
  ],
  hooks: {
    afterChange: [
      async ({ operation, req }) => {
        if (operation !== 'create') return

        // Probabilistic cleanup: run on ~2% of inserts to reduce concurrent DELETE races.
        // Old entries will still be purged within ~50 log writes on average.
        if (Math.random() > 0.02) return

        // Purge entries older than configured retention period.
        // Intentionally NOT passing `req` so cleanup runs in its own transaction
        // and does not extend the duration of the log-insert transaction.
        const retentionDays = Number(process.env.ACTIVITY_LOG_RETENTION_DAYS) || 180
        const cutoff = new Date()
        cutoff.setDate(cutoff.getDate() - retentionDays)

        try {
          await req.payload.delete({
            collection: 'activity-log',
            where: {
              createdAt: { less_than: cutoff.toISOString() },
            },
          })
        } catch {
          // Non-critical — don't fail the insert if cleanup fails
        }
      },
    ],
  },
  timestamps: true,
}
