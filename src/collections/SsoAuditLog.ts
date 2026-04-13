import type { CollectionConfig } from 'payload'

/**
 * SSO Audit Log Collection
 *
 * Stores emergency login events received from WordPress telemetry.
 * Read-only in admin — events are created via the telemetry API endpoint.
 *
 * TTL: Entries older than 90 days are purged on each new insert.
 */
export const SsoAuditLog: CollectionConfig = {
  slug: 'sso-audit-log',
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'method', 'success', 'createdAt'],
    group: 'System',
  },
  access: {
    read: ({ req: { user } }) => {
      if (!user) return false
      return user.role === 'admin'
    },
    create: () => false,
    update: () => false,
    delete: ({ req: { user } }) => {
      if (!user) return false
      return user.role === 'admin'
    },
  },
  hooks: {
    afterChange: [
      async ({ operation, req }) => {
        if (operation !== 'create') return

        // Purge entries older than 90 days
        const ninetyDaysAgo = new Date()
        ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90)

        try {
          await req.payload.delete({
            collection: 'sso-audit-log',
            where: {
              createdAt: { less_than: ninetyDaysAgo.toISOString() },
            },
            req,
          })
        } catch {
          // Non-critical — don't fail the insert if cleanup fails
          console.warn('[SsoAuditLog] Failed to purge old entries')
        }
      },
    ],
  },
  fields: [
    {
      name: 'email',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'method',
      type: 'select',
      required: true,
      options: [
        { label: 'Emergency Token', value: 'emergency_token' },
        { label: 'Backup Code', value: 'backup_code' },
      ],
    },
    {
      name: 'success',
      type: 'checkbox',
      required: true,
      defaultValue: false,
    },
    {
      name: 'ipAddress',
      type: 'text',
    },
    {
      name: 'userAgent',
      type: 'text',
    },
    {
      name: 'failureReason',
      type: 'text',
    },
    {
      name: 'wordpressTimestamp',
      type: 'number',
    },
    {
      name: 'alertsSent',
      type: 'checkbox',
      defaultValue: false,
    },
  ],
  timestamps: true,
}
