import type { CollectionConfig } from 'payload'

/**
 * SSO Audit Log Collection
 *
 * Stores emergency login events received from WordPress telemetry.
 * Read-only in admin — events are created via the telemetry API endpoint.
 *
 * TTL: Entries older than AUDIT_LOG_RETENTION_DAYS (default 90) are purged on each new insert.
 */
export const SsoAuditLog: CollectionConfig = {
  slug: 'sso-audit-log',
  labels: {
    singular: 'SSO Audit Log',
    plural: 'SSO Audit Logs',
  },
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

        // Probabilistic cleanup: run on ~2% of inserts to reduce concurrent DELETE races.
        if (Math.random() > 0.02) return

        // Purge entries older than configured retention period.
        // Intentionally NOT passing `req` so cleanup runs in its own transaction.
        const retentionDays = Number(process.env.AUDIT_LOG_RETENTION_DAYS) || 90
        const cutoff = new Date()
        cutoff.setDate(cutoff.getDate() - retentionDays)

        try {
          await req.payload.delete({
            collection: 'sso-audit-log',
            where: {
              createdAt: { less_than: cutoff.toISOString() },
            },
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
        { label: 'Backup Code', value: 'backup_code' },
        { label: 'Emergency Token', value: 'emergency_token' },
        { label: 'YunoHost OIDC', value: 'yunohost_oidc' },
      ],
    },
    {
      name: 'oidcSub',
      type: 'text',
      admin: {
        description: 'OIDC subject (sub) claim from the identity provider',
      },
    },
    {
      name: 'stage',
      type: 'select',
      options: [
        { label: 'OIDC Validated', value: 'oidc_validated' },
        { label: 'TOTP Verified', value: 'totp_verified' },
      ],
      admin: {
        description: 'For YunoHost OIDC: the stage of the login flow',
      },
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
